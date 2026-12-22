import { Avatar, Dialog, Nametag, Texts, useDialog } from "narraleaf-react";

export function GameDialog() {
  const { done, isNarrator } = useDialog();

  return (
    <Dialog className="nlr-dialog">
      {!isNarrator && <Nametag className="nlr-nametag" />}
      <div className="nlr-dialog-body">
        <Avatar
          className="nlr-avatar"
          style={{
            width: "var(--nlr-avatar-size)",
            height: "var(--nlr-avatar-size)",
            borderRadius: "14px",
          }}
        />
        <Texts className="nlr-text" defaultColor="#f8fafc" />
      </div>
      <span className={done ? "nlr-next nlr-next-ready" : "nlr-next"} aria-hidden="true">
        ▼
      </span>
    </Dialog>
  );
}
