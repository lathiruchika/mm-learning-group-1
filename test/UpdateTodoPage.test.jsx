import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createTodoApi,
  retrieveOneTodoApi,
  updateTodoApi
} from "../src/components/api/TodoApi";
import { AuthContext } from "../src/components/security/AuthContext";
import UpdateTodoPage from "../src/components/UpdateTodoPage";

vi.mock("../src/components/api/TodoApi", () => ({
  createTodoApi: vi.fn(),
  retrieveOneTodoApi: vi.fn(),
  updateTodoApi: vi.fn()
}));

describe("UpdateTodoPage validation", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    createTodoApi.mockResolvedValue({ data: {} });
    retrieveOneTodoApi.mockResolvedValue({
      data: { description: "Existing task", targetDate: "2026-11-15" }
    });
    updateTodoApi.mockResolvedValue({ data: {} });
  });

  function renderTodoPage(id) {
    return render(
      <AuthContext.Provider value={{ username: "testuser" }}>
        <MemoryRouter initialEntries={[`/list-todos/${id}`]}>
          <Routes>
            <Route path="/list-todos/:id" element={<UpdateTodoPage />} />
            <Route path="/list-todos" element={<div>Todo list</div>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );
  }

  function submitForm() {
    fireEvent.submit(screen.getByRole("button", { name: "Save" }).closest("form"));
  }

  it("blocks API calls when required fields are invalid", async () => {
    renderTodoPage("-1");

    submitForm();
    expect(await screen.findByText("Enter atlease 8 characters for description")).toBeTruthy();
    expect(screen.getByText("Please enter a date")).toBeTruthy();
    expect(createTodoApi).not.toHaveBeenCalled();
    expect(updateTodoApi).not.toHaveBeenCalled();
  });

  it("blocks the edit handler when required fields are invalid", async () => {
    const { container } = renderTodoPage("42");
    await waitFor(() => {
      expect(retrieveOneTodoApi).toHaveBeenCalledWith("testuser", "42");
    });

    fireEvent.change(container.querySelector('[name="description"]'), {
      target: { value: "" }
    });
    fireEvent.change(container.querySelector('[name="targetDate"]'), {
      target: { value: "" }
    });
    submitForm();

    expect(await screen.findByText("Enter atlease 8 characters for description")).toBeTruthy();
    expect(screen.getByText("Please enter a date")).toBeTruthy();
    expect(updateTodoApi).not.toHaveBeenCalled();
    expect(createTodoApi).not.toHaveBeenCalled();
  });

  it("associates each inline error with its invalid field", async () => {
    renderTodoPage("-1");

    submitForm();

    const description = screen.getByLabelText("Description");
    const targetDate = screen.getByLabelText("TargetDate");
    const descriptionError = await screen.findByText("Enter atlease 8 characters for description");
    const targetDateError = screen.getByText("Please enter a date");

    expect(description.getAttribute("aria-invalid")).toBe("true");
    expect(description.classList.contains("is-invalid")).toBe(true);
    expect(description.getAttribute("aria-describedby")).toBe("description-error");
    expect(descriptionError.id).toBe("description-error");

    expect(targetDate.getAttribute("aria-invalid")).toBe("true");
    expect(targetDate.classList.contains("is-invalid")).toBe(true);
    expect(targetDate.getAttribute("aria-describedby")).toBe("targetDate-error");
    expect(targetDateError.id).toBe("targetDate-error");
  });

  it("accepts descriptions at the 8-character minimum", async () => {
    const { container } = renderTodoPage("-1");
    fireEvent.change(container.querySelector('[name="targetDate"]'), {
      target: { value: "2026-11-15" }
    });
    fireEvent.change(container.querySelector('[name="description"]'), {
      target: { value: "1234567" }
    });

    submitForm();
    expect(await screen.findByText("Enter atlease 8 characters for description")).toBeTruthy();
    expect(createTodoApi).not.toHaveBeenCalled();

    fireEvent.change(container.querySelector('[name="description"]'), {
      target: { value: "12345678" }
    });

    await waitFor(() => {
      expect(screen.queryByText("Enter atlease 8 characters for description")).toBeNull();
    });
    expect(createTodoApi).not.toHaveBeenCalled();
  });

  it("clears only the corrected field error after an invalid submit", async () => {
    const { container } = renderTodoPage("-1");

    submitForm();
    expect(await screen.findByText("Enter atlease 8 characters for description")).toBeTruthy();
    expect(screen.getByText("Please enter a date")).toBeTruthy();

    fireEvent.change(container.querySelector('[name="description"]'), {
      target: { value: "Valid description" }
    });

    await waitFor(() => {
      expect(screen.queryByText("Enter atlease 8 characters for description")).toBeNull();
    });
    expect(container.querySelector('[name="description"]').getAttribute("aria-invalid")).toBe("false");
    expect(container.querySelector('[name="description"]').classList.contains("is-invalid")).toBe(false);
    expect(container.querySelector('[name="description"]').getAttribute("aria-describedby")).toBeNull();
    expect(screen.getByText("Please enter a date")).toBeTruthy();
    expect(container.querySelector('[name="targetDate"]').getAttribute("aria-invalid")).toBe("true");
    expect(container.querySelector('[name="targetDate"]').classList.contains("is-invalid")).toBe(true);

    fireEvent.change(container.querySelector('[name="targetDate"]'), {
      target: { value: "2026-11-15" }
    });

    await waitFor(() => {
      expect(screen.queryByText("Please enter a date")).toBeNull();
    });
    expect(container.querySelector('[name="targetDate"]').getAttribute("aria-invalid")).toBe("false");
    expect(container.querySelector('[name="targetDate"]').classList.contains("is-invalid")).toBe(false);
    expect(container.querySelector('[name="targetDate"]').getAttribute("aria-describedby")).toBeNull();
    expect(createTodoApi).not.toHaveBeenCalled();
    expect(updateTodoApi).not.toHaveBeenCalled();
  });

  it("calls the create handler with valid values", async () => {
    const { container } = renderTodoPage("-1");
    fireEvent.change(container.querySelector('[name="description"]'), {
      target: { value: "New task" }
    });
    fireEvent.change(container.querySelector('[name="targetDate"]'), {
      target: { value: "2026-11-15" }
    });

    submitForm();

    await waitFor(() => {
      expect(createTodoApi).toHaveBeenCalledWith("testuser", {
        id: "-1",
        username: "testuser",
        description: "New task",
        targetDate: "2026-11-15",
        done: false
      });
    });
    expect(updateTodoApi).not.toHaveBeenCalled();
  });

  it("calls the edit handler with valid values", async () => {
    renderTodoPage("42");

    await waitFor(() => {
      expect(retrieveOneTodoApi).toHaveBeenCalledWith("testuser", "42");
    });
    submitForm();

    await waitFor(() => {
      expect(updateTodoApi).toHaveBeenCalledWith("testuser", "42", {
        id: "42",
        username: "testuser",
        description: "Existing task",
        targetDate: "2026-11-15",
        done: false
      });
    });
    expect(createTodoApi).not.toHaveBeenCalled();
  });

  it.each([
    ["missing response envelope", undefined],
    ["missing todo data", {}],
    ["null todo data", { data: null }],
    ["array todo data", { data: [] }],
    ["missing description", { data: { targetDate: "2026-11-15" } }],
    ["null description", { data: { description: null, targetDate: "2026-11-15" } }],
    ["non-string description", { data: { description: 42, targetDate: "2026-11-15" } }],
    ["short description", { data: { description: "Short", targetDate: "2026-11-15" } }],
    ["missing target date", { data: { description: "Existing task" } }],
    ["empty target date", { data: { description: "Existing task", targetDate: "" } }],
    ["null target date", { data: { description: "Existing task", targetDate: null } }],
    ["non-string target date", { data: { description: "Existing task", targetDate: 42 } }],
    ["invalid target date", { data: { description: "Existing task", targetDate: "2026-02-31" } }]
  ])("keeps the edit form gated for a %s response", async (_label, response) => {
    retrieveOneTodoApi.mockResolvedValueOnce(response);
    renderTodoPage("42");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Unable to load todo. Please try again."
    );
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.queryByLabelText("Description")).toBeNull();
    expect(updateTodoApi).not.toHaveBeenCalled();
  });

  it("keeps the form unavailable while the edit request is loading", async () => {
    let resolveRequest;
    retrieveOneTodoApi.mockReturnValueOnce(new Promise(resolve => {
      resolveRequest = resolve;
    }));

    renderTodoPage("42");

    expect(screen.getByRole("status").textContent).toBe("Loading todo...");
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect(screen.queryByLabelText("Description")).toBeNull();

    resolveRequest({
      data: { description: "Existing task", targetDate: "2026-11-15" }
    });
    expect(await screen.findByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("shows a safe GET failure and retries until valid data loads", async () => {
    retrieveOneTodoApi
      .mockRejectedValueOnce(new Error("Backend stack trace: private failure detail"))
      .mockResolvedValueOnce({
        data: { description: "Retried task", targetDate: "2026-11-15" }
      });

    renderTodoPage("42");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Unable to load todo. Please try again."
    );
    expect(screen.queryByText(/private failure detail/i)).toBeNull();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.getByLabelText("Description").value).toBe("Retried task");
    expect(retrieveOneTodoApi).toHaveBeenCalledTimes(2);
  });

  it("allows retry after an invalid edit response", async () => {
    retrieveOneTodoApi
      .mockResolvedValueOnce({
        data: { description: "Short", targetDate: "2026-11-15" }
      })
      .mockResolvedValueOnce({
        data: { description: "Recovered task", targetDate: "2026-11-15" }
      });

    renderTodoPage("42");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Unable to load todo. Please try again."
    );
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("button", { name: "Save" })).toBeTruthy();
    expect(screen.getByLabelText("Description").value).toBe("Recovered task");
    expect(retrieveOneTodoApi).toHaveBeenCalledTimes(2);
  });

  it("shows generic POST failure feedback, preserves values, and permits resubmission", async () => {
    createTodoApi
      .mockRejectedValueOnce(new Error("Backend stack trace: private failure detail"))
      .mockResolvedValueOnce({ data: {} });

    const { container } = renderTodoPage("-1");
    fireEvent.change(container.querySelector('[name="description"]'), {
      target: { value: "New task" }
    });
    fireEvent.change(container.querySelector('[name="targetDate"]'), {
      target: { value: "2026-11-15" }
    });

    submitForm();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Unable to create todo. Please try again."
    );
    expect(screen.queryByText(/private failure detail/i)).toBeNull();
    expect(screen.getByLabelText("Description").value).toBe("New task");
    expect(screen.getByLabelText("TargetDate").value).toBe("2026-11-15");

    submitForm();

    expect(await screen.findByText("Todo list")).toBeTruthy();
    expect(createTodoApi).toHaveBeenCalledTimes(2);
    expect(createTodoApi).toHaveBeenLastCalledWith("testuser", {
      id: "-1",
      username: "testuser",
      description: "New task",
      targetDate: "2026-11-15",
      done: false
    });
  });

  it("shows generic PUT failure feedback, preserves values, and permits resubmission", async () => {
    updateTodoApi
      .mockRejectedValueOnce(new Error("Backend stack trace: private failure detail"))
      .mockResolvedValueOnce({ data: {} });

    const { container } = renderTodoPage("42");
    await screen.findByRole("button", { name: "Save" });
    fireEvent.change(container.querySelector('[name="description"]'), {
      target: { value: "Edited task" }
    });
    fireEvent.change(container.querySelector('[name="targetDate"]'), {
      target: { value: "2026-12-01" }
    });

    submitForm();

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Unable to update todo. Please try again."
    );
    expect(screen.queryByText(/private failure detail/i)).toBeNull();
    expect(screen.getByLabelText("Description").value).toBe("Edited task");
    expect(screen.getByLabelText("TargetDate").value).toBe("2026-12-01");

    submitForm();

    expect(await screen.findByText("Todo list")).toBeTruthy();
    expect(updateTodoApi).toHaveBeenCalledTimes(2);
    expect(updateTodoApi).toHaveBeenLastCalledWith("testuser", "42", {
      id: "42",
      username: "testuser",
      description: "Edited task",
      targetDate: "2026-12-01",
      done: false
    });
  });
});