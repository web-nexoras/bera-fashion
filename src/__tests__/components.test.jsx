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

describe("SSLCommerzPayModal", () => {
  it("renders payment popup details, surfaces errors, and shows gateway redirect link", async () => {
    const user = userEvent.setup();
    const order = {
      _id: "65f000000000000000000999",
      orderNumber: "BF-2026-0999",
      items: [{ name: "Cashmere Sweater", quantity: 1 }],
      pricing: { total: 2450 },
    };

    const spy = vi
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

    expect(screen.getByText("Complete SSLCommerz Payment")).toBeInTheDocument();
    expect(screen.getByText("BF-2026-0999")).toBeInTheDocument();
    expect(screen.getByText("bKash")).toBeInTheDocument();
    expect(screen.getByText("Initial timeout")).toBeInTheDocument();

    const retryBtn = screen.getByRole("button", { name: /retry sslcommerz/i });
    await user.click(retryBtn);
    expect(await screen.findByText("Gateway busy")).toBeInTheDocument();

    const retryAgainBtn = screen.getByRole("button", { name: /retry sslcommerz/i });
    await user.click(retryAgainBtn);

    expect(await screen.findByText(/payment session ready/i)).toBeInTheDocument();
    const openLink = screen.getByRole("link", { name: /open sslcommerz gateway/i });
    expect(openLink).toHaveAttribute("href", "https://sandbox.sslcommerz.com/gw/session-1");
    expect(spy).toHaveBeenCalledWith(order._id);
    spy.mockRestore();
  });
});
