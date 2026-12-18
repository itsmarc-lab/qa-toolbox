// Previews and results are moved into a side column. On wide screens it sits on the left.
import { createContext, useContext } from "react";
import { createPortal } from "react-dom";
export const Slot = createContext(null);
export default function Side({ children }) {
  const slot = useContext(Slot);
  return slot ? createPortal(children, slot) : children;
}
