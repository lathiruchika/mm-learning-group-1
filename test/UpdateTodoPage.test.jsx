import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTodoApi, updateTodoApi } from "../src/components/api/TodoApi";
import AuthProvider from "../src/components/security/AuthProvider";
import UpdateTodoPage from "../src/components/UpdateTodoPage";

vi.mock("../src/components/api/TodoApi", () => ({
  createTodoApi: vi.fn(),
  retrieveOneTodoApi: vi.fn(),
  updateTodoApi: vi.fn()
}));

describe("UpdateTodoPage validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("clears only the corrected field error after an invalid submit", async () => {
    const { container } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/list-todos/-1"]}>
          <Routes>
            <Route path="/list-todos/:id" element={<UpdateTodoPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    fireEvent.submit(screen.getByRole("button", { name: "Save" }).closest("form"));

    expect(await screen.findByText("Enter atlease 8 characters for description")).toBeTruthy();
    expect(screen.getByText("Please enter a date")).toBeTruthy();

    fireEvent.change(container.querySelector('[name="description"]'), {
      target: { value: "Valid description" }
    });

    await waitFor(() => {
      expect(screen.queryByText("Enter atlease 8 characters for description")).toBeNull();
    });
    expect(screen.getByText("Please enter a date")).toBeTruthy();

    fireEvent.change(container.querySelector('[name="targetDate"]'), {
      target: { value: "2026-11-15" }
    });

    await waitFor(() => {
      expect(screen.queryByText("Please enter a date")).toBeNull();
    });
    expect(createTodoApi).not.toHaveBeenCalled();
    expect(updateTodoApi).not.toHaveBeenCalled();
  });
});