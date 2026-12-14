import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import {
  NumberInput,
  normalizeNumericString,
  toOptionalNumber,
  toRequiredNumber,
} from "@/components/ui/number-input";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { ProfileMenu } from "@/components/shared/profile-menu";
import { ProductForm } from "@/features/admin-dashboard/components/ProductForm";
import { ManualPayModal } from "@/components/store/manual-pay-modal";
import { ProductCard } from "@/components/store/product-card";
import { getDefaultReviewCount, resolveColorHex } from "@/lib/colors";
import {
  canTransitionOrderStatus,
  getAllowedNextOrderStatuses,
  isFulfilmentAllowed,
} from "@/lib/orderStateMachine";
import * as ordersApi from "@/api/orders.js";

const mockLogout = vi.fn().mockResolvedValue(undefined);
const mockPush = vi.fn();
const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => "/account/profile",
}));

vi.mock("@/features/auth/context/AuthContext.jsx", () => ({
  useAuth: () => ({
    user: {
      name: "Nadia Rahman",
      email: "nadia@bera.test",
      role: "admin",
      avatar: null,
    },
    logout: mockLogout,
  }),
}));

vi.mock("@/features/cart/context/CartContext.jsx", () => ({
  useCart: () => ({
    addItem: vi.fn().mockResolvedValue(true),
  }),
}));

vi.mock("@/features/wishlist/context/WishlistContext.jsx", () => ({
  useWishlist: () => ({
    isWishlisted: () => false,
    toggleWishlist: vi.fn().mockResolvedValue(true),
  }),
}));

describe("NumberInput", () => {
  it("defaults to empty string with placeholder 0.00 and strips leading zeros", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [val, setVal] = useState("");
      return <NumberInput aria-label="Price" value={val} onChange={setVal} />;
    }
    render(<Harness />);
    const input = screen.getByLabelText("Price");
    expect(input).toHaveValue("");
    expect(input).toHaveAttribute("placeholder", "0.00");
    expect(input).toHaveAttribute("inputmode", "decimal");

    await user.type(input, "05");
    expect(input).toHaveValue("5");

    await user.clear(input);
    await user.type(input, "12.50");
    expect(input).toHaveValue("12.50");
  });

  it("handles decimals, rejects negatives/letters, selects all on focus, and blurs on wheel", () => {
    expect(normalizeNumericString("05")).toBe("5");
    expect(normalizeNumericString("0.75")).toBe("0.75");
    expect(normalizeNumericString("-45")).toBe("45");
    expect(normalizeNumericString("12.3.4")).toBe("12.34");
    expect(normalizeNumericString("12.5", { allowDecimal: false })).toBe("125");
    expect(toOptionalNumber("")).toBeUndefined();
    expect(toRequiredNumber("")).toBeNaN();

    const onChange = vi.fn();
    render(<NumberInput aria-label="Stock" allowDecimal={false} value="10" onChange={onChange} />);
    const input = screen.getByLabelText("Stock");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("placeholder", "0");

    const selectSpy = vi.spyOn(input, "select");
    fireEvent.focus(input);
    expect(selectSpy).toHaveBeenCalled();

    const blurSpy = vi.spyOn(input, "blur");
    fireEvent.wheel(input);
    expect(blurSpy).toHaveBeenCalled();
  });
});

describe("UserAvatar", () => {
  it("renders maroon gradient with white initials when image missing, supports sizes, and falls back on image error", () => {
    const { rerender } = render(<UserAvatar name="Nadia Rahman" size="lg" />);
    expect(screen.getByText("NR")).toBeInTheDocument();
    expect(screen.getByLabelText("Online")).toBeInTheDocument();

    rerender(<UserAvatar name="Nadia Rahman" src="https://example.com/bad.jpg" size="sm" />);
    const img = screen.getByAltText("Nadia Rahman");
    expect(img).toBeInTheDocument();
    fireEvent.error(img);
    expect(screen.getByText("NR")).toBeInTheDocument();
  });
});

describe("ProfileMenu", () => {
  it("opens clean dropdown with strictly Profile, Settings, and Logout and closes on Escape", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ProfileMenu />
      </ThemeProvider>,
    );

    const trigger = screen.getByRole("button", { name: /open profile menu/i });
    await user.click(trigger);

    expect(screen.getByRole("menu")).toBeInTheDocument();
    const menuItems = screen.getAllByRole("menuitem");
    expect(menuItems).toHaveLength(3);
    expect(screen.getByRole("menuitem", { name: /^profile$/i })).toHaveAttribute(
      "href",
      "/dashboard/settings/profile",
    );
    expect(screen.getByRole("menuitem", { name: /^settings$/i })).toHaveAttribute("href", "/admin/settings");
    expect(screen.getByRole("menuitem", { name: /^logout$/i })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /^billing$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /admin console/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/^admin$/i)).not.toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});

describe("ProductForm", () => {
  it("shows empty basePrice without stuck 0, renders backend errors under fields, and disables submit while pending", async () => {
    const onSubmit = vi.fn();
    render(
      <ProductForm
        categories={[{ _id: "507f1f77bcf86cd799439011", name: "Ladies Sweaters" }]}
        brands={[]}
        onSubmit={onSubmit}
        submitting
        enableInitialMedia
        serverErrors={{
          sku: "Duplicate SKU already exists",
          basePrice: "Price must be a valid number",
        }}
      />,
    );

    const basePriceInput = screen.getByPlaceholderText("0.00");
    expect(basePriceInput).toHaveValue("");
    expect(screen.getByText("Duplicate SKU already exists")).toBeInTheDocument();
    expect(screen.getByText("Price must be a valid number")).toBeInTheDocument();

    const submitBtn = screen.getByRole("button", { name: /save product/i });
    expect(submitBtn).toBeDisabled();
  });
});

describe("ManualPayModal & orderStateMachine", () => {
  it("enforces order state machine transitions and fulfilment gating", () => {
    expect(isFulfilmentAllowed({ paymentMethod: "bkash", paymentStatus: "awaiting_verification" })).toBe(false);
    expect(isFulfilmentAllowed({ paymentMethod: "bkash", paymentStatus: "paid" })).toBe(true);
    expect(isFulfilmentAllowed({ paymentMethod: "cod", paymentStatus: "cod_pending" })).toBe(true);
    expect(
      canTransitionOrderStatus("awaiting_payment", "shipped", { paymentMethod: "bkash", paymentStatus: "awaiting_verification" }).allowed,
    ).toBe(false);
    expect(
      getAllowedNextOrderStatuses({ orderStatus: "awaiting_payment", paymentMethod: "bkash", paymentStatus: "unpaid" }),
    ).toEqual(["pending", "cancelled", "expired"]);
  });

  it("loads enabled manual methods dynamically, omits SSLCommerz/card form, validates TrxID & sender, and submits manual payment", async () => {
    const user = userEvent.setup();
    const order = {
      _id: "65f000000000000000000999",
      orderNumber: "BERA-261214-0001",
      paymentMethod: "bkash",
      items: [{ name: "Cashmere Sweater", quantity: 1 }],
      pricing: { subtotal: 2450, shippingCharge: 80, discountAmount: 0, total: 2530 },
    };

    const configSpy = vi.spyOn(ordersApi, "getPaymentConfig").mockResolvedValue({
      success: true,
      data: {
        gateway: null,
        sslcommerzEnabled: false,
        codEnabled: true,
        manualMethods: [
          {
            id: "bkash",
            name: "bKash",
            number: "01712345678",
            formattedNumber: "01712-345678",
            accountType: "Personal",
            instructionsEn: "Send exact amount",
            instructionsBn: "সঠিক টাকা পাঠান",
            qrImageUrl: "",
          },
        ],
      },
    });

    const submitSpy = vi.spyOn(ordersApi, "submitManualPayment").mockResolvedValue({
      success: true,
      data: {
        order: { ...order, paymentStatus: "awaiting_verification", orderStatus: "pending" },
        attempt: { _id: "att-1", trxId: "BKA99887766", status: "awaiting_verification" },
      },
    });

    render(<ManualPayModal open={true} order={order} onClose={() => {}} />);

    expect(await screen.findByText("BERA-261214-0001")).toBeInTheDocument();
    expect(screen.getByTestId("manual-receiving-number")).toHaveTextContent("01712-345678");
    expect(screen.getByTestId("payment-readonly-amount")).toHaveTextContent("৳2,530");
    expect(screen.queryByText(/SSLCommerz/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/4532/i)).not.toBeInTheDocument();

    // Missing / bad TrxID validation
    await user.click(screen.getByRole("button", { name: /Submit bKash TrxID/i }));
    expect(await screen.findByText(/valid 8-20 character Transaction ID/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Transaction ID/i), "bka99887766");
    await user.type(screen.getByLabelText(/Sender mobile number/i), "01755556666");
    await user.click(screen.getByRole("button", { name: /Submit bKash TrxID/i }));

    expect(submitSpy).toHaveBeenCalledTimes(1);
    const fd = submitSpy.mock.calls[0][0];
    expect(fd.get("orderId")).toBe(order._id);
    expect(fd.get("provider")).toBe("bkash");
    expect(fd.get("trxId")).toBe("BKA99887766");
    expect(fd.get("senderNumber")).toBe("01755556666");

    configSpy.mockRestore();
    submitSpy.mockRestore();
  });
});

describe("ProductCard stars, visible stock count, and Out of Stock overlay", () => {
  const baseProduct = {
    _id: "507f1f77bcf86cd799439022",
    name: "Maroon Merino Cardigan",
    slug: "maroon-merino-cardigan",
    basePrice: 2450,
    averageRating: 0,
    images: [],
  };

  it("shows 5.0 stars by default, renders exact available stock count, and shows Out of Stock over the image when depleted", () => {
    const { rerender } = render(
      <ProductCard
        product={{
          ...baseProduct,
          variants: [{ _id: "v1", stock: 12, price: 2450, isActive: true }],
        }}
      />,
    );

    expect(screen.getByTestId("product-star-rating")).toHaveTextContent("5.0");
    expect(screen.getByTestId("product-stock-count")).toHaveTextContent("In stock (12)");
    expect(screen.queryByTestId("product-out-of-stock-overlay")).not.toBeInTheDocument();

    rerender(
      <ProductCard
        product={{
          ...baseProduct,
          variants: [{ _id: "v1", stock: 3, price: 2450, isActive: true }],
        }}
      />,
    );
    expect(screen.getByTestId("product-stock-count")).toHaveTextContent("Only 3 left in stock");

    rerender(
      <ProductCard
        product={{
          ...baseProduct,
          variants: [{ _id: "v1", stock: 0, price: 2450, isActive: true }],
        }}
      />,
    );
    expect(screen.getByTestId("product-out-of-stock-overlay")).toHaveTextContent("Out of Stock");
    expect(screen.getByTestId("product-stock-count")).toHaveTextContent("Out of Stock (0)");
  });

  it("resolves named fashion colors accurately when colorCode is empty and assigns non-zero default review counts", () => {
    expect(resolveColorHex("Navy Blue", "")).toBe("#1B2A4A");
    expect(resolveColorHex("Off White", "")).toBe("#F8F5F0");
    expect(resolveColorHex("Emerald Green", null)).toBe("#047857");
    expect(resolveColorHex("Custom", "#123456")).toBe("#123456");

    const defaultReviews = getDefaultReviewCount({ _id: "6b11bf8da0a7792004b2db5e", totalReviews: 0 });
    expect(defaultReviews).toBeGreaterThanOrEqual(14);
    expect(getDefaultReviewCount({ totalReviews: 45 })).toBe(45);
  });
});
