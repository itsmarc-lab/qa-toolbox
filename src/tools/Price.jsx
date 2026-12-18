// Price calculator with validated inputs and a complete total breakdown.
import { useState } from "react";
import { Field, Output } from "../ui.jsx";

const INITIAL = { Price: "100", Quantity: "1", "Discount %": "0", Voucher: "0", "Tax %": "0", Shipping: "0" };
const number = (value) => value.trim() === "" ? NaN : Number(value);

export function Price() {
  const [values, setValues] = useState(INITIAL);
  const errors = Object.fromEntries(Object.keys(values).map((key) => {
    const value = number(values[key]);
    if (!Number.isFinite(value) || value < 0) return [key, "Enter 0 or more."];
    if (key === "Discount %" && value > 100) return [key, "Maximum is 100."];
    if (key === "Quantity" && !Number.isInteger(value)) return [key, "Enter a whole number."];
    return [key, ""];
  }));
  const price = number(values.Price), quantity = number(values.Quantity), discount = number(values["Discount %"]);
  const voucher = number(values.Voucher), taxRate = number(values["Tax %"]), shipping = number(values.Shipping);
  const subtotal = price * quantity;
  const discountAmount = subtotal * discount / 100;
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const voucherAmount = Math.min(voucher, afterDiscount);
  const net = afterDiscount - voucherAmount;
  const tax = net * taxRate / 100;
  const total = net + tax + shipping;
  const invalid = Object.values(errors).some(Boolean);
  const output = invalid ? "" : `Subtotal: ${subtotal.toFixed(2)}\nDiscount: -${discountAmount.toFixed(2)}\nVoucher: -${voucherAmount.toFixed(2)}\nAfter discounts: ${net.toFixed(2)}\nTax: ${tax.toFixed(2)}\nShipping: ${shipping.toFixed(2)}\nTotal: ${total.toFixed(2)}`;
  return (<>
    {Object.keys(values).map((key) => <Field key={key} label={key} type="number" min="0" step={key === "Quantity" ? "1" : "0.01"} value={values[key]} error={errors[key]} onChange={(value) => setValues({ ...values, [key]: value })} />)}
    {voucher > afterDiscount && <p role="alert">Voucher is capped at the discounted subtotal.</p>}
    <Output text={output} />
  </>);
}
