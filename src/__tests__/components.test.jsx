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
import { SSLCommerzPayModal } from "@/components/store/sslcommerz-pay-modal";
import {
  detectCardBrand,
  formatCardNumber,
  luhnCheck,
  validateExpiry,
} from "@/lib/cardValidation";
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
  it("opens clean dropdown with only Settings and Logout and closes on Escape", async () => {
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
    expect(menuItems).toHaveLength(2);
    expect(screen.getByRole("menuitem", { name: /^settings$/i })).toHaveAttribute("href", "/dashboard/settings");
    expect(screen.getByRole("menuitem", { name: /^logout$/i })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /my profile/i })).not.toBeInTheDocument();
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

describe("SSLCommerzPayModal & cardValidation", () => {
  it("validates Luhn checksum, card brand detection, spacing, and expiry cleanly", () => {
    expect(formatCardNumber("4111111111111111")).toBe("4111 1111 1111 1111");
    expect(detectCardBrand("4111").id).toBe("visa");
    expect(detectCardBrand("5500").id).toBe("mastercard");
    expect(detectCardBrand("3782").id).toBe("amex");
    expect(luhnCheck("4111111111111111")).toBe(true);
    expect(luhnCheck("4111111111111112")).toBe(false);
    expect(validateExpiry("01/20", new Date("2026-12-14"))).toMatch(/expired/i);
    expect(validateExpiry("12/29", new Date("2026-12-14"))).toBeNull();
  });

  it("loads mobile wallets from backend config, validates card preview without transmitting raw card values, and renders gateway redirect", async () => {
    const user = userEvent.setup();
    const order = {
      _id: "65f000000000000000000999",
      orderNumber: "BF-2026-0999",
      items: [{ name: "Cashmere Sweater", quantity: 1 }],
      pricing: { subtotal: 2450, shippingCharge: 0, discountAmount: 0, total: 2450 },
    };

    const configSpy = vi.spyOn(ordersApi, "getPaymentConfig").mockResolvedValue({
      success: true,
      data: {
        gateway: "sslcommerz",
        sandboxMode: true,
        codEnabled: true,
        sslcommerzEnabled: true,
        mobileBankingProviders: [
          { id: "bkash", name: "bKash", gatewayCode: "bkash", tagline: "Instant wallet", enabled: true },
          { id: "nagad", name: "Nagad", gatewayCode: "nagad", tagline: "Quick wallet", enabled: false },
          { id: "rocket", name: "Rocket", gatewayCode: "rocket", tagline: "DBBL wallet", enabled: true },
        ],
      },
    });

    const initSpy = vi
      .spyOn(ordersApi, "initiateOrderPayment")
      .mockResolvedValueOnce({ success: false, message: "Gateway busy" })
      .mockResolvedValueOnce({
        success: true,
        data: { gatewayUrl: "https://sandbox.sslcommerz.com/gw/session-1", tranId: "NF-123" },
      });

    render(
      <SSLCommerzPayModal
        open={true}
        order={order}
        initialError="Initial timeout"
        onClose={() => {}}
      />
    );

    expect(screen.getByText("Secure Payment")).toBeInTheDocument();
    expect(screen.getByText("BF-2026-0999")).toBeInTheDocument();
    expect(await screen.findByText("bKash")).toBeInTheDocument();
    // Nagad was disabled in backend config so it must not appear
    expect(screen.queryByText("Nagad")).not.toBeInTheDocument();
    expect(screen.getByText("Initial timeout")).toBeInTheDocument();

    // First attempt with Mobile Banking -> error banner updates cleanly
    const retryMobileBtn = screen.getByRole("button", { name: /retry bkash/i });
    await user.click(retryMobileBtn);
    expect(await screen.findByText("Gateway busy")).toBeInTheDocument();

    // Switch to Card tab -> verify inline Luhn error, then valid Visa handoff with zero raw card sent
    await user.click(screen.getByRole("radio", { name: /card/i }));
    await user.type(screen.getByPlaceholderText(/4532/i), "4111111111111112");
    await user.type(screen.getByPlaceholderText(/AYESHA RAHMAN/i), "Ayesha Siddiqua");
    await user.type(screen.getByPlaceholderText("MM/YY"), "12/29");
    await user.type(screen.getByPlaceholderText("•••"), "123");

    await user.click(screen.getByRole("button", { name: /retry card payment/i }));
    expect(await screen.findByText(/Enter a valid card number/i)).toBeInTheDocument();

    const numInput = screen.getByPlaceholderText(/4532/i);
    await user.clear(numInput);
    await user.type(numInput, "4111111111111111");
    await user.click(screen.getByRole("button", { name: /proceed to card gateway/i }));

    expect(await screen.findByText(/payment session ready/i)).toBeInTheDocument();
    const openLink = screen.getByRole("link", { name: /open sslcommerz gateway/i });
    expect(openLink).toHaveAttribute("href", "https://sandbox.sslcommerz.com/gw/session-1");

    // Verify zero raw card data passed in initiateOrderPayment call
    const lastCallArgs = initSpy.mock.calls.at(-1);
    expect(lastCallArgs[0]).toBe(order._id);
    expect(lastCallArgs[1]).toMatchObject({
      paymentMethod: "sslcommerz",
      paymentChannel: "card",
      providerCode: "visa",
      paymentMethodLabel: "Visa Card",
    });
    expect(JSON.stringify(lastCallArgs[1])).not.toContain("4111");
    expect(JSON.stringify(lastCallArgs[1])).not.toContain("123");
    expect(JSON.stringify(lastCallArgs[1])).not.toContain("12/29");

    configSpy.mockRestore();
    initSpy.mockRestore();
  });
});
