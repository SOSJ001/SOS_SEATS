// Orange Money payment handler using Monime API
import { monimeService } from "./monime.js";
import { calculateBookingFee } from "./fees.js";
import { formatSlPhone } from "./slPhone";

export { calculateWithdrawalFee } from "./fees.js";

interface TicketPurchaseData {
  eventId: string;
  eventName?: string; // Optional event name for payment description
  selectedTickets: Record<string, number>;
  totalAmount: number;
  ticketDetails: Array<{
    id: string;
    name: string;
    price: number;
    quantity: number;
  }>;
  buyerInfo: {
    wallet_address?: string;
    name: string;
    phone?: string;
  };
}

/**
 * Handle Mobile Money payment using Payment Code (in-app, no redirect)
 */
export async function handleMobileMoneyPaymentWithCode(
  purchaseData: TicketPurchaseData,
  paymentMethod: string = "orange_money"
): Promise<{
  success: boolean;
  paymentCodeId?: string;
  ussdCode?: string;
  error?: string;
  status?: number;
  code?: string;
  apiMessage?: string;
  paymentMethod?: string;
  expiresInSeconds?: number;
}> {
  try {
    // Validate purchase data
    if (purchaseData.totalAmount <= 0) {
      return { success: false, error: "Invalid amount" };
    }

    // Calculate base total (ticket price only; no platform fee)
    const baseTotal = purchaseData.totalAmount;

    // Buyer booking fee from PUBLIC_BOOKING_FEE_MODE (percent or flat per order)
    const monimeFee = calculateBookingFee(baseTotal);
    const totalAmountWithFee = baseTotal + monimeFee;

    // Map payment method to Monime provider IDs
    const providerMap: Record<string, string[]> = {
      orange_money: ["m17"],
      afrimoney: ["m18"],
    };

    const authorizedProviders = providerMap[paymentMethod] || ["m17"];

    // Create payment code name with event name (or default to "SOS SEATS")
    const eventName = purchaseData.eventName || "SOS SEATS";
    const ticketNames = purchaseData.ticketDetails
      .map((t) => t.name)
      .join(", ");
    const paymentCodeName = `${eventName} - ${ticketNames}`.slice(0, 64);
    const selectedTickets = Object.fromEntries(
      Object.entries(purchaseData.selectedTickets).filter(
        ([, quantity]) => Number(quantity) > 0
      )
    );

    const authorizedPhoneNumber = formatSlPhone(
      purchaseData.buyerInfo.phone || ""
    );
    if (!authorizedPhoneNumber) {
      return {
        success: false,
        error: "Enter a valid Sierra Leone mobile money number.",
      };
    }

    // Create payment code. Ticket JSON stays on our API for quote and hold.
    const paymentCode = await monimeService.createPaymentCode(
      paymentCodeName,
      {
        currency: "SLE", // ISO currency code for Sierra Leonean Leone
        value: Math.round(totalAmountWithFee * 100), // Convert to cents
      },
      authorizedProviders,
      {
        event_id: purchaseData.eventId,
        buyer_name: purchaseData.buyerInfo.name,
        payment_method: paymentMethod,
        phone: authorizedPhoneNumber,
        selected_tickets: JSON.stringify(selectedTickets),
      },
      `sos_seats_${purchaseData.eventId}_${Date.now()}`,
      authorizedPhoneNumber
    );

    return {
      success: true,
      paymentCodeId: paymentCode.id,
      ussdCode: paymentCode.ussdCode,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Payment setup failed";
    const details = (error ?? {}) as {
      status?: number;
      code?: string;
      apiMessage?: string;
      paymentCodeId?: string;
      ussdCode?: string;
      paymentMethod?: string;
      expiresInSeconds?: number;
    };

    return {
      success: false,
      error: errorMessage,
      status: details.status,
      code: details.code,
      apiMessage: details.apiMessage,
      paymentCodeId: details.paymentCodeId,
      ussdCode: details.ussdCode,
      paymentMethod: details.paymentMethod,
      expiresInSeconds: details.expiresInSeconds,
    };
  }
}