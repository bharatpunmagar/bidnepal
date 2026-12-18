
const businesses = [
  {
    name: "Sample Business",
    amount: 500,
    status: "confirmed"
  },
  {
    name: "Pending Business",
    amount: 450,
    status: "pending"
  }
];

function formatRupees(amount) {
  return "Rs. " + Number(amount).toLocaleString("en-IN");
}

function renderLeaderboard() {
  const leaderboard = document.getElementById("leaderboard-list");
  const topBusiness = document.getElementById("top-business");
  const topAmount = document.getElementById("top-amount");

  if (!leaderboard) return;

  const confirmed = businesses
    .filter(item => item.status === "confirmed")
    .sort((a, b) => b.amount - a.amount);

  const pending = businesses.filter(
    item => item.status === "pending"
  );

  const sorted = [...confirmed, ...pending];

  if (confirmed.length > 0) {
    topBusiness.textContent = confirmed[0].name;
    topAmount.textContent = formatRupees(confirmed[0].amount);
  }

  leaderboard.innerHTML = sorted.map((item, index) => `
    <div class="leaderboard-item ${item.status === "pending" ? "pending" : ""}">
      <span class="rank">#${index + 1}</span>
      <span class="business-name">${item.name}</span>
      <span class="bid-amount">${formatRupees(item.amount)}</span>
      <span class="bid-status">
        ${item.status === "pending" ? "Check gardai" : "Confirmed"}
      </span>
    </div>
  `).join("");
}

function startCountdown() {
  const countdown = document.getElementById("countdown");
  if (!countdown) return;

  function updateCountdown() {
    const now = new Date();

    const nepalTime = new Date(
      now.toLocaleString("en-US", { timeZone: "Asia/Kathmandu" })
    );

    const midnight = new Date(nepalTime);
    midnight.setHours(24, 0, 0, 0);

    const difference = midnight - nepalTime;

    const hours = Math.floor(difference / 3600000);
    const minutes = Math.floor((difference % 3600000) / 60000);
    const seconds = Math.floor((difference % 60000) / 1000);

    countdown.textContent =
      `${String(hours).padStart(2, "0")}:` +
      `${String(minutes).padStart(2, "0")}:` +
      `${String(seconds).padStart(2, "0")}`;
  }

  updateCountdown();
  setInterval(updateCountdown, 1000);
}

document.addEventListener("DOMContentLoaded", () => {
  renderLeaderboard();
  startCountdown();
});
