// CaffeineCalc - Calculator Logic
// Constants
const DAILY_MAX = 400; // mg
const HALF_LIFE_HOURS = 5; // hours

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('caffeine-form');
    
    // Set default times
    setDefaultTimes();
    
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        calculateCaffeine();
    });
});

function setDefaultTimes() {
    const now = new Date();
    const wakeTime = document.getElementById('wake-time');
    const bedTime = document.getElementById('bed-time');
    const lastCoffeeTime = document.getElementById('last-coffee-time');
    
    // Default wake time: 7:00 AM
    wakeTime.value = '07:00';
    
    // Default bed time: 10:00 PM
    bedTime.value = '22:00';
    
    // Default last coffee: 2 hours ago or 9 AM, whichever is later
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const nineAM = new Date(now);
    nineAM.setHours(9, 0, 0, 0);
    
    const defaultLastCoffee = twoHoursAgo > nineAM ? twoHoursAgo : nineAM;
    lastCoffeeTime.value = formatTime(defaultLastCoffee);
}

function formatTime(date) {
    return date.toTimeString().slice(0, 5);
}

function parseTime(timeString) {
    const [hours, minutes] = timeString.split(':').map(Number);
    return { hours, minutes };
}

function getMinutesSinceMidnight(timeString) {
    const { hours, minutes } = parseTime(timeString);
    return hours * 60 + minutes;
}

function formatMinutesToTime(minutes) {
    const hrs = Math.floor(minutes / 60) % 24;
    const mins = minutes % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

function calculateCaffeineRemaining(initialMg, hoursAgo) {
    // Caffeine decays exponentially with half-life
    // A = A0 * (1/2)^(t / t_half)
    return initialMg * Math.pow(0.5, hoursAgo / HALF_LIFE_HOURS);
}

function calculateCaffeine() {
    // Get input values
    const wakeTime = document.getElementById('wake-time').value;
    const bedTime = document.getElementById('bed-time').value;
    const currentCaffeine = parseFloat(document.getElementById('current-caffeine').value) || 0;
    const lastCoffeeTime = document.getElementById('last-coffee-time').value;
    
    // Get current time
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    
    // Calculate times in minutes since midnight
    const wakeMinutes = getMinutesSinceMidnight(wakeTime);
    const bedMinutes = getMinutesSinceMidnight(bedTime);
    const lastCoffeeMinutes = getMinutesSinceMidnight(lastCoffeeTime);
    
    // Hours since last coffee
    let hoursSinceLastCoffee = (currentMinutes - lastCoffeeMinutes) / 60;
    if (hoursSinceLastCoffee < 0) {
        // Last coffee was yesterday
        hoursSinceLastCoffee += 24;
    }
    
    // Calculate current caffeine in system
    const currentInSystem = calculateCaffeineRemaining(currentCaffeine, hoursSinceLastCoffee);
    
    // Calculate remaining allowance
    const remainingAllowance = Math.max(0, DAILY_MAX - currentCaffeine);
    
    // Calculate hours until bedtime
    let hoursUntilBedtime = (bedMinutes - currentMinutes) / 60;
    if (hoursUntilBedtime < 0) {
        // Bedtime is tomorrow
        hoursUntilBedtime += 24;
    }
    
    // Calculate caffeine level at bedtime
    const caffeineAtBedtime = calculateCaffeineRemaining(currentInSystem, hoursUntilBedtime);
    
    // Calculate cutoff time (when caffeine would be low enough for sleep)
    // Target: <50mg at bedtime for good sleep
    const TARGET_SLEEP_CAFFEINE = 50;
    
    let cutoffTimeMinutes = null;
    let canHaveMore = false;
    let safeAmount = 0;
    
    if (currentInSystem <= TARGET_SLEEP_CAFFEINE) {
        // Current level is already safe for sleep
        // Calculate how much more they can have
        // We want: (currentInSystem + x) * (0.5)^(hoursUntilBedtime/5) <= 50
        // Solving: x <= 50 / (0.5)^(hoursUntilBedtime/5) - currentInSystem
        const maxAtBedtime = TARGET_SLEEP_CAFFEINE / Math.pow(0.5, hoursUntilBedtime / HALF_LIFE_HOURS);
        safeAmount = Math.max(0, maxAtBedtime - currentInSystem);
        safeAmount = Math.min(safeAmount, remainingAllowance);
        canHaveMore = safeAmount > 10; // At least 10mg to be meaningful
        cutoffTimeMinutes = currentMinutes;
    } else {
        // Current level is too high, calculate when it drops enough
        // currentInSystem * (0.5)^(hours/5) = 50
        // hours = 5 * log2(currentInSystem / 50)
        const hoursToSafe = HALF_LIFE_HOURS * Math.log2(currentInSystem / TARGET_SLEEP_CAFFEINE);
        cutoffTimeMinutes = currentMinutes + (hoursToSafe * 60);
        canHaveMore = false;
        safeAmount = 0;
    }
    
    // Normalize cutoff time
    cutoffTimeMinutes = ((cutoffTimeMinutes % (24 * 60)) + (24 * 60)) % (24 * 60);
    
    // Determine status
    let status = 'safe';
    let statusIcon = '🟢';
    let statusText = 'Safe to drink';
    let message = '';
    
    const percentageOfMax = (currentCaffeine / DAILY_MAX) * 100;
    
    if (currentCaffeine >= DAILY_MAX) {
        status = 'stop';
        statusIcon = '🔴';
        statusText = 'Stop now!';
        message = "You've reached your daily caffeine limit. Time to switch to decaf!";
    } else if (caffeineAtBedtime > TARGET_SLEEP_CAFFEINE && hoursUntilBedtime < 8) {
        status = 'stop';
        statusIcon = '🔴';
        statusText = 'Stop now!';
        message = `You'll still have ${Math.round(caffeineAtBedtime)}mg in your system at bedtime. No more caffeine!`;
    } else if (percentageOfMax > 75 || caffeineAtBedtime > 25) {
        status = 'caution';
        statusIcon = '🟡';
        statusText = 'Proceed with caution';
        if (canHaveMore && safeAmount > 0) {
            message = `You can have about ${Math.round(safeAmount)}mg more, but watch the clock!`;
        } else {
            message = "You're getting close to your limit. Consider stopping soon.";
        }
    } else {
        status = 'safe';
        statusIcon = '🟢';
        statusText = 'Safe to drink';
        if (canHaveMore && safeAmount > 0) {
            message = `You're good! You can have about ${Math.round(safeAmount)}mg more caffeine.`;
        } else {
            message = "You're well within safe limits. Enjoy your coffee!";
        }
    }
    
    // Update UI
    updateResults({
        status,
        statusIcon,
        statusText,
        message,
        remainingAllowance: Math.round(remainingAllowance),
        cutoffTime: formatMinutesToTime(cutoffTimeMinutes),
        currentInSystem: Math.round(currentInSystem),
        caffeineAtBedtime: Math.round(caffeineAtBedtime),
        percentageOfMax
    });
}

function updateResults(data) {
    const results = document.getElementById('results');
    const statusIndicator = document.getElementById('status-indicator');
    const statusIcon = document.getElementById('status-icon');
    const statusText = document.getElementById('status-text');
    const remainingMg = document.getElementById('remaining-mg');
    const cutoffTime = document.getElementById('cutoff-time');
    const currentSystem = document.getElementById('current-system');
    const bedtimeLevel = document.getElementById('bedtime-level');
    const message = document.getElementById('message');
    const zoneMarker = document.getElementById('zone-marker');
    
    // Show results
    results.classList.remove('hidden');
    
    // Update status
    statusIndicator.className = `status-indicator ${data.status}`;
    statusIcon.textContent = data.statusIcon;
    statusText.textContent = data.statusText;
    
    // Update values
    remainingMg.textContent = `${data.remainingAllowance} mg`;
    cutoffTime.textContent = data.cutoffTime;
    currentSystem.textContent = `${data.currentInSystem} mg`;
    bedtimeLevel.textContent = `${data.caffeineAtBedtime} mg`;
    
    // Update message
    message.className = `message ${data.status}`;
    message.textContent = data.message;
    
    // Update zone marker position (0% to 100%)
    const markerPosition = Math.min(100, Math.max(0, data.percentageOfMax));
    zoneMarker.style.left = `${markerPosition}%`;
    
    // Scroll to results on mobile
    if (window.innerWidth <= 480) {
        results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}
