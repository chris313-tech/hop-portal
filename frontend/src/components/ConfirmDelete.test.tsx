import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDelete } from "./ConfirmDelete";

test("asks before deleting and only calls onConfirm after Yes", async () => {
  const onConfirm = vi.fn().mockResolvedValue(undefined);
  render(<ConfirmDelete label="Ama Mensah" onConfirm={onConfirm} />);
  await userEvent.click(screen.getByRole("button", { name: "Delete Ama Mensah" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("Are you sure you want to delete Ama Mensah?");
  await userEvent.click(screen.getByRole("button", { name: "No, keep it" }));
  expect(onConfirm).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Delete Ama Mensah" }));
  await userEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
  expect(onConfirm).toHaveBeenCalledOnce();
});
