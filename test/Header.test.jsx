import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Header from "../src/components/Header";
import { AuthContext } from "../src/components/security/AuthContext";

describe("Header presentation", () => {
  afterEach(() => {
    cleanup();
  });

  function renderHeader(authContext, route = "/") {
    return render(
      <AuthContext.Provider value={authContext}>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path="/logout" element={<div>Logged out route</div>} />
            <Route path="*" element={<Header />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );
  }

  it("shows Login only for an unauthenticated user", () => {
    renderHeader({ isAuthenticated: false, logout: vi.fn(), username: null });

    expect(screen.getByRole("link", { name: "LogIn" }).getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("link", { name: "Yours Todo Lists" })).toBeNull();
    expect(screen.queryByRole("link", { name: "LogOut" })).toBeNull();
  });

  it("shows auth-dependent links and marks the active Todo route", () => {
    renderHeader(
      { isAuthenticated: true, logout: vi.fn(), username: "darshan" },
      "/list-todos"
    );

    expect(screen.queryByRole("link", { name: "LogIn" })).toBeNull();
    const todosLink = screen.getByRole("link", { name: "Yours Todo Lists" });
    expect(todosLink.classList.contains("active")).toBe(true);
    expect(todosLink.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Home" })).toBeTruthy();
  });

  it("marks the active Welcome route", () => {
    renderHeader(
      { isAuthenticated: true, logout: vi.fn(), username: "darshan" },
      "/welcome/darshan"
    );

    const homeLink = screen.getByRole("link", { name: "Home" });
    expect(homeLink.classList.contains("active")).toBe(true);
    expect(homeLink.getAttribute("aria-current")).toBe("page");
  });

  it("logout calls auth logout and navigates to the public logout route", () => {
    const logout = vi.fn();
    renderHeader(
      { isAuthenticated: true, logout, username: "darshan" },
      "/welcome/darshan"
    );

    fireEvent.click(screen.getByRole("link", { name: "LogOut" }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Logged out route")).toBeTruthy();
  });

  it("keeps the mobile toggler keyboard-operable and exposes its state", () => {
    renderHeader({ isAuthenticated: false, logout: vi.fn(), username: null });

    const toggler = screen.getByRole("button", { name: "Toggle navigation" });
    expect(toggler.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggler);
    expect(toggler.getAttribute("aria-expanded")).toBe("true");
  });
});
