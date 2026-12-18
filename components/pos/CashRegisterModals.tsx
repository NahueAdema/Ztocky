"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { moneyFormatter } from "@/lib/format";
import { type CashRegister } from "./types";

interface CashRegisterModalsProps {
  showOpenModal: boolean;
  setShowOpenModal: (v: boolean) => void;
  showCloseModal: boolean;
  setShowCloseModal: (v: boolean) => void;
  openingAmount: string;
  setOpeningAmount: (v: string) => void;
  closingAmount: string;
  setClosingAmount: (v: string) => void;
  register: CashRegister | null;
  cartCount?: number;
  onOpenRegister: () => void;
  onCloseRegister: () => void;
}

export function CashRegisterModals({
  showOpenModal,
  setShowOpenModal,
  showCloseModal,
  setShowCloseModal,
  openingAmount,
  setOpeningAmount,
  closingAmount,
  setClosingAmount,
  register,
  cartCount = 0,
  onOpenRegister,
  onCloseRegister,
}: CashRegisterModalsProps) {
  const [confirmClose, setConfirmClose] = useState(false);

  const requestClose = () => {
    if (cartCount > 0) {
      setConfirmClose(true);
      return;
    }
    onCloseRegister();
  };

  return (
    <>
      <Modal
        open={showOpenModal}
        onClose={() => setShowOpenModal(false)}
        title="Abrir caja"
        description="Contá el efectivo que hay en la caja al empezar el día."
        size="sm"
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setShowOpenModal(false)}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={onOpenRegister}>
              Abrir caja
            </Button>
          </div>
        }
      >
        <Field label="Efectivo inicial" hint="Si no hay dinero, poné 0.">
          {(props) => (
            <Input
              {...props}
              type="number"
              value={openingAmount}
              onChange={(e) => setOpeningAmount(e.target.value)}
              placeholder="Ej: 50000"
              min={0}
              autoFocus
            />
          )}
        </Field>
      </Modal>

      <Modal
        open={showCloseModal && Boolean(register)}
        onClose={() => setShowCloseModal(false)}
        title="Cerrar caja"
        description="Contá cuánto efectivo hay realmente en la caja."
        size="sm"
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setShowCloseModal(false)}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={requestClose}>
              Cerrar caja
            </Button>
          </div>
        }
      >
        {register && (
          <div className="space-y-4">
            <div className="rounded-xl bg-muted/60 p-3 text-sm">
              <div className="flex justify-between py-0.5">
                <span className="text-muted-foreground">Apertura</span>
                <span>{moneyFormatter.format(register.openingAmount)}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-muted-foreground">Ventas en efectivo</span>
                <span>{moneyFormatter.format(register.cashSales)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 font-bold">
                <span>Debería haber</span>
                <span>{moneyFormatter.format(register.openingAmount + register.cashSales)}</span>
              </div>
            </div>
            <Field label="Efectivo contado">
              {(props) => (
                <Input
                  {...props}
                  type="number"
                  value={closingAmount}
                  onChange={(e) => setClosingAmount(e.target.value)}
                  placeholder="Ej: 132000"
                  min={0}
                  autoFocus
                />
              )}
            </Field>
            {closingAmount && (
              <p
                className={`rounded-xl px-3 py-2 text-center text-sm font-semibold ${
                  Number(closingAmount) === register.openingAmount + register.cashSales
                    ? "bg-success-light text-success"
                    : "bg-warning-light text-warning"
                }`}
              >
                Diferencia:{" "}
                {moneyFormatter.format(
                  Number(closingAmount) - register.openingAmount - register.cashSales,
                )}
              </p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmClose}
        title="Quedan productos en el carrito"
        description={`Hay ${cartCount} producto${cartCount === 1 ? "" : "s"} en el carrito. Al cerrar la caja se van a borrar. ¿Querés seguir?`}
        confirmLabel="Sí, cerrar y vaciar"
        variant="warning"
        onCancel={() => setConfirmClose(false)}
        onConfirm={() => {
          setConfirmClose(false);
          onCloseRegister();
        }}
      />
    </>
  );
}
