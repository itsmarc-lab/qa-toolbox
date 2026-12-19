// Price calculator with validated inputs and a complete total breakdown.
import { useState } from "react";
import { Field, Output } from "../ui.jsx";
import Side from "../Side.jsx";

const INITIAL = { Price: "100", Quantity: "1", "Discount %": "0", Voucher: "0", "Tax %": "0", Shipping: "0" };
const number = (value) => value.trim() === "" ? NaN : Number(value);
const keypadCompatible = (value) => /^\d*(?:\.\d*)?$/.test(value);

export function editPriceKeypad(value, key, wholeNumber) {
  if (key === "clear") return "";
  if (!keypadCompatible(value)) return value;
  const current = value;
  if (key === "backspace") return current.slice(0, -1);
  if (key === ".") {
    if (wholeNumber || current.includes(".")) return current;
    return (current || "0") + ".";
  }
  return current === "0" ? key : current + key;
}

export function Price() {
  const [values, setValues] = useState(INITIAL);
  const [selected, setSelected] = useState("Price");
  const [keypadValue, setKeypadValue] = useState(INITIAL.Price);
  const [keypadError, setKeypadError] = useState("");
  const pressKey = (key) => {
    if (key !== "clear" && !keypadCompatible(keypadValue)) {
      setKeypadError("Clear this value before using the keypad.");
      return;
    }
    setKeypadError("");
    const next = editPriceKeypad(keypadValue, key, selected === "Quantity");
    setKeypadValue(next);
    setValues((current) => ({ ...current, [selected]: next.endsWith(".") ? next.slice(0, -1) : next }));
  };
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
    <div className="price-fields">{Object.keys(values).map((key) => <div key={key} className={selected === key ? "price-selected" : undefined}><Field label={key} type="number" min="0" step={key === "Quantity" ? "1" : "0.01"} value={values[key]} error={errors[key]} onFocus={() => { setSelected(key); setKeypadValue(values[key]); setKeypadError(""); }} onChange={(value) => { setValues({ ...values, [key]: value }); if (selected === key) { setKeypadValue(value); setKeypadError(""); } }} /></div>)}</div>
    {voucher > afterDiscount && <p role="alert">Voucher is capped at the discounted subtotal.</p>}
    <Side><section className="price-keypad" aria-label="Number keypad">
      <h3>Number keypad</h3>
      <p>Select a field, then use the keypad.</p>
      <p aria-live="polite">Editing: {selected}</p>
      <output aria-label="Keypad value">{keypadValue || "Empty"}</output>
      {keypadError && <p className="error" role="alert">{keypadError}</p>}
      <div className="price-keypad-keys">
        {["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0"].map((key) => <button type="button" key={key} disabled={key === "." && selected === "Quantity"} aria-label={key === "." ? "Decimal point" : key} onClick={() => pressKey(key)}>{key}</button>)}
        <button type="button" aria-label="Backspace" onClick={() => pressKey("backspace")}>⌫</button>
        <button type="button" className="price-keypad-clear action-danger" onClick={() => pressKey("clear")}>Clear</button>
      </div>
    </section></Side>
    <Output text={output} className="price-output" />
  </>);
}
