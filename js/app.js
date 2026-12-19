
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

  const pending = businesses.filter(item => item.status === "pending");
  const sorted = [...confirmed, ...pending];

  if (confirmed.length > 0) {
    if (topBusiness) topBusiness.textContent = confirmed[0].name;
    if (topAmount) topAmount.textContent = formatRupees(confirmed[0].amount);
  }

  leaderboard.innerHTML = sorted.map((item, index) => `
    <div class="leaderboard-row ${item.status === "pending" ? "pending" : ""}">
      <span class="rank">#${index + 1}</span>

      <div class="business-info">
        <span class="business-name">${item.name}</span>
        <span class="status-badge">
          ${item.status === "pending" ? "Check gardai" : "Confirmed"}
        </span>
      </div>

      <span class="bid-amount">${formatRupees(item.amount)}</span>
    </div>
  `).join("");
}

/* DAILY NEPAL TIME RESET */

function startCountdown() {
  const countdown = document.getElementById("countdown");
  if (!countdown) return;

  function updateCountdown() {
    const now = new Date();

    const nepalTime = new Date(
      now.toLocaleString("en-US", {
        timeZone: "Asia/Kathmandu"
      })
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

/* NEPALI NEW YEAR SURPRISE REVEAL */

function startSurpriseCountdown() {
  const targetDate = new Date(
    "2027-04-14T00:00:00+05:45"
  ).getTime();

  const timer = document.getElementById("surprise-timer");
  const message = document.getElementById("surprise-message");
  const surpriseSection = document.getElementById("surprise-section");
  const revealSection = document.getElementById("surprise-reveal");

  const daysElement = document.getElementById("surprise-days");
  const hoursElement = document.getElementById("surprise-hours");
  const minutesElement = document.getElementById("surprise-minutes");
  const secondsElement = document.getElementById("surprise-seconds");

  if (!timer || !revealSection) return;

  let interval;

  function revealSurprise() {
    if (interval) clearInterval(interval);

    if (surpriseSection) surpriseSection.hidden = true;

    revealSection.hidden = false;

    revealSection.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }

  function updateCountdown() {
    const now = Date.now();
    const difference = targetDate - now;

    if (difference <= 0) {
      revealSurprise();
      return;
    }

    const days = Math.floor(difference / 86400000);
    const hours = Math.floor((difference % 86400000) / 3600000);
    const minutes = Math.floor((difference % 3600000) / 60000);
    const seconds = Math.floor((difference % 60000) / 1000);

    daysElement.textContent = String(days).padStart(3, "0");
    hoursElement.textContent = String(hours).padStart(2, "0");
    minutesElement.textContent = String(minutes).padStart(2, "0");
    secondsElement.textContent = String(seconds).padStart(2, "0");

    if (message) {
      message.textContent = "🤫 The surprise is still a secret!";
    }
  }

  updateCountdown();

  if (Date.now() < targetDate) {
    interval = setInterval(updateCountdown, 1000);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  renderLeaderboard();
  startCountdown();
  startSurpriseCountdown();
});
