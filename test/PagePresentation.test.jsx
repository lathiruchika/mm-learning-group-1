import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListTodos from "../src/components/ListTodos";
import Login from "../src/components/Login";
import LogOut from "../src/components/LogOut";
import UpdateTodoPage from "../src/components/UpdateTodoPage";
import Welcome from "../src/components/Welcome";
import { AuthContext } from "../src/components/security/AuthContext";
import {
  deleteTodoApi,
  retrieveTodosForAllUsers
} from "../src/components/api/TodoApi";

vi.mock("../src/components/api/TodoApi", () => ({
  createTodoApi: vi.fn(),
  deleteTodoApi: vi.fn(),
  retrieveOneTodoApi: vi.fn(),
  retrieveTodosForAllUsers: vi.fn(),
  updateTodoApi: vi.fn()
}));

describe("Page presentation", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function renderWithAuth(element, authContext, route = "/") {
    return render(
      <AuthContext.Provider value={authContext}>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path="*" element={element} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );
  }

  it("renders the Welcome CTA and consistent page container", () => {
    const { container } = renderWithAuth(
      <Routes>
        <Route path="/welcome/:username" element={<Welcome />} />
      </Routes>,
      { isAuthenticated: true, username: "darshan" },
      "/welcome/darshan"
    );

    expect(container.querySelector(".container")).toBeTruthy();
    expect(container.querySelector(".container.my-4.py-4")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Welcome" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "View Todos" }).getAttribute("href")).toBe("/list-todos");
  });

  it("renders Logout confirmation and Login/Home CTAs", () => {
    renderWithAuth(<LogOut />, { isAuthenticated: false, username: null });

    expect(screen.getByRole("heading", { name: "You are Logged Out" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Login" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/");
  });

  it("shows Login feedback for an authentication failure", () => {
    const login = vi.fn(() => false);
    const setAuthenticated = vi.fn();
    renderWithAuth(
      <Login />,
      { isAuthenticated: false, login, setAuthenticated, username: null }
    );

    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Authentication Failed");
    expect(alert.classList.contains("alert-danger")).toBe(true);
  });

  it("uses consistent Todo page containers", async () => {
    const { container } = render(
      <AuthContext.Provider value={{ isAuthenticated: true, username: "darshan" }}>
        <MemoryRouter initialEntries={["/list-todos/-1"]}>
          <Routes>
            <Route path="/list-todos/:id" element={<UpdateTodoPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(container.querySelector(".container.my-4.py-4")).toBeTruthy();
    expect(await screen.findByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("shows loading, then empty feedback for a Todo retrieval", async () => {
    let resolveRequest;
    retrieveTodosForAllUsers.mockReturnValueOnce(new Promise(resolve => {
      resolveRequest = resolve;
    }));

    renderWithAuth(
      <ListTodos />,
      { isAuthenticated: true, username: "darshan" },
      "/list-todos"
    );

    expect(screen.getByRole("status").textContent).toBe("Loading todos...");

    resolveRequest({ data: [] });

    expect(await screen.findByText("No todos found.")).toBeTruthy();
  });

  it("shows retrieval failure and retries to a populated Todo table", async () => {
    retrieveTodosForAllUsers
      .mockRejectedValueOnce(new Error("Backend private detail"))
      .mockResolvedValueOnce({
        data: [{
          id: 7,
          description: "Learn testing",
          done: false,
          targetDate: "2026-12-20"
        }]
      });
    deleteTodoApi.mockResolvedValue({ data: {} });

    renderWithAuth(
      <ListTodos />,
      { isAuthenticated: true, username: "darshan" },
      "/list-todos"
    );

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Unable to retrieve todos. Please try again."
    );
    expect(screen.queryByText(/Backend private detail/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("table")).toBeTruthy();
    expect(screen.getByText("Learn testing")).toBeTruthy();
    expect(retrieveTodosForAllUsers).toHaveBeenCalledTimes(2);
  });

  it("renders populated Todo rows with Add, Delete, and Update controls", async () => {
    retrieveTodosForAllUsers.mockResolvedValue({
      data: [{
        id: 3,
        description: "Existing task",
        done: true,
        targetDate: "2026-11-15"
      }]
    });

    renderWithAuth(
      <ListTodos />,
      { isAuthenticated: true, username: "darshan" },
      "/list-todos"
    );

    await screen.findByRole("table");
    expect(screen.getByText("Existing task")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add New Todo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Update" })).toBeTruthy();
  });
});
