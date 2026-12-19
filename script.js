const STORAGE_KEY = "ledgerly-transactions-v1";
const THEME_KEY = "ledgerly-theme-v1";
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const form = document.querySelector("#transactionForm");
const transactionList = document.querySelector("#transactionList");
const formMessage = document.querySelector("#formMessage");
const typeInput = document.querySelector("#type");
let transactions = loadTransactions();

function loadTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((item) => item && typeof item.id === "string" && typeof item.description === "string" && Number.isFinite(item.amount) && item.amount > 0 && ["income", "expense"].includes(item.type)) : [];
  } catch {
    return [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch {
    showMessage("Your browser could not save this change. Check available storage.");
  }
}

function showMessage(message, success = false) {
  formMessage.textContent = message;
  formMessage.classList.toggle("success", success);
}

function renderSummary() {
  const income = transactions.filter(({ type }) => type === "income").reduce((sum, item) => sum + item.amount, 0);
  const expenses = transactions.filter(({ type }) => type === "expense").reduce((sum, item) => sum + item.amount, 0);
  document.querySelector("#incomeTotal").textContent = currency.format(income);
  document.querySelector("#expenseTotal").textContent = currency.format(expenses);
  document.querySelector("#balanceTotal").textContent = currency.format(income - expenses);
  document.querySelector("#transactionCount").textContent = transactions.length;
  document.querySelector("#exportButton").disabled = transactions.length === 0;
  renderCategorySummary();
}

function renderCategorySummary() {
  const totals = transactions.filter(({ type }) => type === "expense").reduce((result, item) => {
    result[item.category] = (result[item.category] || 0) + item.amount;
    return result;
  }, {});
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const section = document.querySelector("#categorySummary");
  const bars = document.querySelector("#categoryBars");
  section.hidden = entries.length === 0;
  bars.innerHTML = "";
  const max = entries[0]?.[1] || 1;
  entries.forEach(([name, amount]) => {
    const row = document.createElement("div");
    row.className = "category-item";
    const label = document.createElement("span");
    label.className = "category-name";
    label.textContent = name;
    const track = document.createElement("span");
    track.className = "category-track";
    const fill = document.createElement("span");
    fill.className = "category-fill";
    fill.style.width = `${Math.max(5, amount / max * 100)}%`;
    track.append(fill);
    const value = document.createElement("span");
    value.className = "category-value";
    value.textContent = currency.format(amount);
    row.append(label, track, value);
    bars.append(row);
  });
}

function renderTransactions() {
  const query = document.querySelector("#searchInput").value.trim().toLowerCase();
  const typeFilter = document.querySelector("#filterType").value;
  const shown = transactions.filter((item) => {
    const matchesText = `${item.description} ${item.category}`.toLowerCase().includes(query);
    return matchesText && (typeFilter === "all" || item.type === typeFilter);
  }).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  transactionList.innerHTML = "";
  if (!shown.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const icon = document.createElement("span");
    icon.className = "empty-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = query || typeFilter !== "all" ? "⌕" : "＋";
    const title = document.createElement("h3");
    title.textContent = query || typeFilter !== "all" ? "No matches found" : "Your story starts here";
    const copy = document.createElement("p");
    copy.textContent = query || typeFilter !== "all" ? "Try a different search or filter." : "Add your first transaction and see your money come into focus.";
    empty.append(icon, title, copy);
    transactionList.append(empty);
    return;
  }
  shown.forEach((item) => {
    const row = document.createElement("article");
    row.className = "transaction-row";
    const main = document.createElement("div");
    main.className = "transaction-main";
    const symbol = document.createElement("span");
    symbol.className = `transaction-symbol ${item.type}`;
    symbol.setAttribute("aria-hidden", "true");
    symbol.textContent = item.type === "income" ? "↙" : "↗";
    const copy = document.createElement("div");
    copy.className = "transaction-copy";
    const title = document.createElement("p");
    title.className = "transaction-title";
    title.textContent = item.description;
    const meta = document.createElement("div");
    meta.className = "transaction-meta";
    const category = document.createElement("span");
    category.textContent = item.category;
    const date = document.createElement("span");
    date.textContent = formatDate(item.date);
    meta.append(category, date);
    copy.append(title, meta);
    main.append(symbol, copy);
    const amount = document.createElement("span");
    amount.className = `transaction-amount ${item.type}`;
    amount.textContent = `${item.type === "income" ? "+" : "−"}${currency.format(item.amount)}`;
    const remove = document.createElement("button");
    remove.className = "delete-button";
    remove.type = "button";
    remove.dataset.id = item.id;
    remove.setAttribute("aria-label", `Delete ${item.description}`);
    remove.title = "Delete transaction";
    remove.textContent = "×";
    row.append(main, amount, remove);
    transactionList.append(row);
  });
}

function formatDate(value) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

document.querySelectorAll(".type-option").forEach((button) => {
  button.addEventListener("click", () => {
    typeInput.value = button.dataset.type;
    document.querySelectorAll(".type-option").forEach((option) => {
      const selected = option === button;
      option.classList.toggle("selected", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
    showMessage("");
  });
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const description = String(data.get("description") || "").trim();
  const amount = Number(data.get("amount"));
  const category = String(data.get("category") || "");
  const date = String(data.get("date") || "");
  if (!description) return showMessage("Please enter a description.");
  if (!Number.isFinite(amount) || amount <= 0) return showMessage("Amount must be a number greater than zero.");
  if (!category) return showMessage("Please choose a category.");
  if (!date) return showMessage("Please choose a date.");
  transactions.push({ id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, description, amount: Math.round(amount * 100) / 100, type: typeInput.value, category, date, createdAt: Date.now() });
  saveTransactions();
  form.reset();
  document.querySelector("#date").value = new Date().toISOString().slice(0, 10);
  document.querySelector("#category").selectedIndex = 0;
  showMessage("Transaction added successfully.", true);
  render();
});

transactionList.addEventListener("click", (event) => {
  const button = event.target.closest(".delete-button");
  if (!button) return;
  transactions = transactions.filter(({ id }) => id !== button.dataset.id);
  saveTransactions();
  render();
});

document.querySelector("#searchInput").addEventListener("input", renderTransactions);
document.querySelector("#filterType").addEventListener("change", renderTransactions);
document.querySelector("#exportButton").addEventListener("click", () => {
  if (!transactions.length) return;
  const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
  const rows = [["Description", "Amount", "Type", "Category", "Date"], ...transactions.map(({ description, amount, type, category, date }) => [description, amount.toFixed(2), type, category, date])];
  const csv = rows.map((row) => row.map(quote).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "ledgerly-transactions.csv";
  link.click();
  URL.revokeObjectURL(link.href);
});

document.querySelector("#jumpToForm").addEventListener("click", () => {
  document.querySelector("#addTransaction").scrollIntoView({ behavior: "smooth", block: "center" });
  document.querySelector("#description").focus({ preventScroll: true });
});

document.querySelector("#themeToggle").addEventListener("click", (event) => {
  const dark = document.body.classList.toggle("dark");
  localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  event.currentTarget.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
});

const savedTheme = localStorage.getItem(THEME_KEY);
if (savedTheme === "dark") {
  document.body.classList.add("dark");
  document.querySelector("#themeToggle").setAttribute("aria-label", "Switch to light mode");
}
document.querySelector("#todayLabel").textContent = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(new Date());
document.querySelector("#date").value = new Date().toISOString().slice(0, 10);
function render() { renderSummary(); renderTransactions(); }
render();
