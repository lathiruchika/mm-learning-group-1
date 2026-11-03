import { expect, test } from "@playwright/test";

const apiBase = "http://localhost:8080";

async function login(page) {
  await page.goto("/");
  await page.getByRole("textbox").nth(0).fill("darshan");
  await page.getByRole("textbox").nth(1).fill("dummy");
  await page.getByRole("button", { name: "Login" }).click();
}

async function mockTodosApi(page, initialTodos = []) {
  const todos = new Map(initialTodos.map(todo => [String(todo.id), todo]));
  let nextId = Math.max(0, ...initialTodos.map(todo => Number(todo.id))) + 1;
  const writes = [];

  await page.route(`${apiBase}/**`, async route => {
    const request = route.request();
    const method = request.method();
    const pathname = new URL(request.url()).pathname;
    const corsHeaders = { "access-control-allow-origin": "*" };

    if (method === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          ...corsHeaders,
          "access-control-allow-methods": "GET,POST,PUT,OPTIONS",
          "access-control-allow-headers": "Content-Type,Authorization"
        }
      });
      return;
    }

    if (method === "GET" && pathname === "/users/darshan/todos") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify([...todos.values()])
      });
      return;
    }

    const todoMatch = pathname.match(/^\/users\/darshan\/todos\/(\d+)$/);
    if (method === "GET" && todoMatch) {
      const todo = todos.get(todoMatch[1]);
      await route.fulfill({
        status: todo ? 200 : 404,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify(todo ?? { error: "not found" })
      });
      return;
    }

    if (method === "POST" && pathname === "/users/darshan/todos") {
      const body = request.postDataJSON();
      const todo = { ...body, id: nextId++, username: "darshan" };
      todos.set(String(todo.id), todo);
      writes.push({ method, todo });
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify(todo)
      });
      return;
    }

    if (method === "PUT" && todoMatch) {
      const body = request.postDataJSON();
      const todo = { ...body, id: Number(todoMatch[1]), username: "darshan" };
      todos.set(todoMatch[1], todo);
      writes.push({ method, todo });
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: corsHeaders,
        body: JSON.stringify(todo)
      });
      return;
    }

    await route.fulfill({ status: 404, headers: corsHeaders, body: "Not Found" });
  });

  return writes;
}

test("shows validation errors and clears only the corrected field", async ({ page }) => {
  const writes = await mockTodosApi(page);
  await login(page);
  await page.getByRole("link", { name: "here" }).click();
  await page.getByText("Add New Todo").click();

  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter atlease 8 characters for description")).toBeVisible();
  await expect(page.getByText("Please enter a date")).toBeVisible();

  await page.locator('[name="description"]').fill("Valid description");
  await expect(page.getByText("Enter atlease 8 characters for description")).toHaveCount(0);
  await expect(page.getByText("Please enter a date")).toBeVisible();

  await page.locator('[name="targetDate"]').fill("2026-11-15");
  await expect(page.getByText("Please enter a date")).toHaveCount(0);
  expect(writes).toHaveLength(0);
});

test("submits a valid new Todo through the mocked frontend API flow", async ({ page }) => {
  const writes = await mockTodosApi(page);
  await login(page);
  await page.getByRole("link", { name: "here" }).click();
  await page.getByText("Add New Todo").click();

  await page.locator('[name="description"]').fill("New valid Todo");
  await page.locator('[name="targetDate"]').fill("2026-11-15");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("cell", { name: "New valid Todo" })).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0].method).toBe("POST");
});

test("submits an edited Todo through the mocked frontend API flow", async ({ page }) => {
  const initialTodo = {
    id: 7,
    username: "darshan",
    description: "Existing Todo",
    targetDate: "2026-11-15",
    done: false
  };
  const writes = await mockTodosApi(page, [initialTodo]);
  await login(page);
  await page.getByRole("link", { name: "here" }).click();

  const todoRow = page.getByRole("row", { name: /Existing Todo/ });
  await todoRow.getByRole("button", { name: "Update" }).click();
  await page.locator('[name="description"]').fill("Updated valid Todo");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("cell", { name: "Updated valid Todo" })).toBeVisible();
  expect(writes).toHaveLength(1);
  expect(writes[0].method).toBe("PUT");
});