import { GameMenu as MenuContainer, Item } from "narraleaf-react";

export function GameMenu({ items }: { items: number[] }) {
  return (
    <MenuContainer className="nlr-menu">
      <div className="nlr-menu-panel">
        {items.map((index) => (
          <Item
            key={index}
            className="nlr-menu-item"
            defaultColor="#f8fafc"
          />
        ))}
      </div>
    </MenuContainer>
  );
}
