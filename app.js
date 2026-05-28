// Global Application State
let raceData = null;
let currentLap = 1;
let totalLaps = 1;
let replayInterval = null;
let isPlaying = false;
let playbackSpeed = 500; // ms per lap

// Chart Instances
let degradationChart = null;
let optimizerChart = null;

// Document Ready
document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

// Initialize Dashboard Application
async function initApp() {
    setupEventListeners();
    const gpSelector = document.getElementById("gp-select");
    await loadGPData(gpSelector.value);
}

// Setup Dashboard Event Listeners
function setupEventListeners() {
    // Grand Prix Selector
    document.getElementById("gp-select").addEventListener("change", async (e) => {
        await loadGPData(e.target.value);
    });

    // Tab buttons
    const tabButtons = document.querySelectorAll(".tab-btn");
    tabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            tabButtons.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            const tabId = btn.getAttribute("data-tab");
            const tabPanes = document.querySelectorAll(".tab-pane");
            tabPanes.forEach(pane => pane.classList.remove("active"));
            document.getElementById(tabId).classList.add("active");
            
            // Re-render charts when switching tabs to ensure proper scaling
            if (tabId === "tab-tire-degradation" && degradationChart) {
                degradationChart.resize();
            } else if (tabId === "tab-pit-optimizer") {
                updateSimulation();
            }
        });
    });

    // Race Replay Playback Controls
    document.getElementById("btn-play").addEventListener("click", startReplay);
    document.getElementById("btn-pause").addEventListener("click", pauseReplay);
    document.getElementById("btn-reset").addEventListener("click", resetReplay);
    
    // Lap Slider scrubbing
    const slider = document.getElementById("lap-slider");
    slider.addEventListener("input", (e) => {
        currentLap = parseInt(e.target.value);
        updateReplayFrame(currentLap);
    });

    // Playback Speed dropdown
    document.getElementById("speed-select").addEventListener("change", (e) => {
        playbackSpeed = parseInt(e.target.value);
        if (isPlaying) {
            pauseReplay();
            startReplay();
        }
    });

    // Tire Degradation Driver Filter
    document.getElementById("driver-filter-select").addEventListener("change", (e) => {
        renderDegradationChart(e.target.value);
    });

    // Simulator Configuration sliders & selectors
    const simInputs = [
        "sim-driver-lead", "sim-driver-chase",
        "sim-current-gap-slider", "sim-pit-lap-slider",
        "sim-pit-loss-slider", "sim-outlap-delta-slider"
    ];
    simInputs.forEach(id => {
        document.getElementById(id).addEventListener("input", (e) => {
            // Update visual slider display values
            if (id === "sim-current-gap-slider") {
                document.getElementById("sim-current-gap-val").textContent = e.target.value + "s";
            } else if (id === "sim-pit-lap-slider") {
                document.getElementById("sim-pit-lap-val").textContent = "Lap " + e.target.value;
            } else if (id === "sim-pit-loss-slider") {
                document.getElementById("sim-pit-loss-val").textContent = e.target.value + "s";
            } else if (id === "sim-outlap-delta-slider") {
                document.getElementById("sim-outlap-delta-val").textContent = e.target.value + "s";
            }
            updateSimulation();
        });
    });

    // Tire selector buttons in simulator
    const tireBtns = document.querySelectorAll(".btn-tire-selector");
    tireBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            tireBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            updateSimulation();
        });
    });
}

// Fetch and load GP Data
async function loadGPData(gpKey) {
    pauseReplay();
    
    // Clear elements
    document.getElementById("leaderboard-list").innerHTML = "<div class='loading-spinner'><i class='fa-solid fa-spinner fa-spin'></i> LOADING GP DATA...</div>";
    document.getElementById("stint-gantt").innerHTML = "";
    
    try {
        const response = await fetch(`data/${gpKey}.json`);
        if (!response.ok) {
            throw new Error(`Data file data/${gpKey}.json not found.`);
        }
        raceData = await response.json();
        
        totalLaps = raceData.session_info.total_laps;
        currentLap = 1;
        
        // Update summary cards
        document.getElementById("card-gp-name").querySelector(".card-value").textContent = raceData.session_info.gp_name;
        document.getElementById("card-laps").querySelector(".card-value").textContent = totalLaps + " Laps";
        
        // Find winner
        const winner = raceData.session_info.results.find(r => r.finish_position === 1) || raceData.session_info.results[0];
        document.getElementById("card-winner").querySelector(".card-value").textContent = winner ? winner.full_name : "Unknown";
        
        // Winner strategy from stints
        if (winner && raceData.stints[winner.driver]) {
            const strategyStr = raceData.stints[winner.driver].map(s => s.compound.substring(0, 1)).join(" ➔ ");
            document.getElementById("card-winner-strategy").querySelector(".card-value").textContent = strategyStr;
        } else {
            document.getElementById("card-winner-strategy").querySelector(".card-value").textContent = "N/A";
        }
        
        document.getElementById("card-pit-loss").querySelector(".card-value").textContent = raceData.session_info.avg_pit_loss.toFixed(1) + "s";

        // Setup sliders
        const lapSlider = document.getElementById("lap-slider");
        lapSlider.max = totalLaps;
        lapSlider.value = 1;
        document.getElementById("total-lap-num").textContent = totalLaps;
        document.getElementById("current-lap-num").textContent = "1";

        const simPitSlider = document.getElementById("sim-pit-lap-slider");
        simPitSlider.max = totalLaps - 5;
        simPitSlider.value = Math.floor(totalLaps / 3);
        document.getElementById("sim-pit-lap-val").textContent = "Lap " + simPitSlider.value;

        // Load Driver selection filters
        populateDriverSelectors();

        // Render sections
        renderStintGantt();
        updateReplayFrame(1);
        renderDegradationChart("ALL");
        updateSimulation();

    } catch (err) {
        console.error("Error loading Grand Prix data:", err);
        document.getElementById("leaderboard-list").innerHTML = `
            <div class='alert alert-info' style='background: rgba(239,35,60,0.1); border-color: var(--tyre-soft);'>
                <strong><i class="fa-solid fa-triangle-exclamation"></i> Error loading dashboard data</strong>
                <p style='color: #ff8b8b; font-family: monospace; margin: 0.5rem 0;'>${err.name}: ${err.message}</p>
                <p>Please check the browser console or verify that:</p>
                <ul style='margin-left: 1.5rem; font-size: 0.75rem; color: var(--f1-text-secondary);'>
                    <li>Your browser is connected to the internet to load Chart.js from the CDN.</li>
                    <li>The telemetry data files exist under <code>dashboard/data/</code>.</li>
                </ul>
                <pre style='font-size: 0.65rem; color: var(--f1-text-muted); background: rgba(0,0,0,0.3); padding: 0.5rem; margin-top: 0.5rem; overflow-x: auto;'>${err.stack}</pre>
            </div>
        `;
    }
}

// Populate selectors with drivers available in this session
function populateDriverSelectors() {
    const filterSelect = document.getElementById("driver-filter-select");
    const leadSelect = document.getElementById("sim-driver-lead");
    const chaseSelect = document.getElementById("sim-driver-chase");

    // Clear options
    filterSelect.innerHTML = '<option value="ALL">All Drivers</option>';
    leadSelect.innerHTML = '';
    chaseSelect.innerHTML = '';

    const results = raceData.session_info.results;
    
    results.forEach((res, i) => {
        // Driver filter
        const opt = document.createElement("option");
        opt.value = res.driver;
        opt.textContent = `${res.driver} (${res.team})`;
        filterSelect.appendChild(opt);

        // Lead selector
        const optLead = document.createElement("option");
        optLead.value = res.driver;
        optLead.textContent = `${res.driver} (${res.team})`;
        if (i === 0) optLead.selected = true; // default 1st
        leadSelect.appendChild(optLead);

        // Chase selector
        const optChase = document.createElement("option");
        optChase.value = res.driver;
        optChase.textContent = `${res.driver} (${res.team})`;
        if (i === 1) optChase.selected = true; // default 2nd
        chaseSelect.appendChild(optChase);
    });
}

// Render Constructor Tire Stints Gantt Chart
function renderStintGantt() {
    const container = document.getElementById("stint-gantt");
    container.innerHTML = "";

    const results = raceData.session_info.results;
    
    results.forEach(res => {
        const driver = res.driver;
        const driverStints = raceData.stints[driver] || [];
        
        if (driverStints.length === 0) return;

        const row = document.createElement("div");
        row.className = "gantt-row";

        const label = document.createElement("div");
        label.className = "gantt-driver-label";
        label.textContent = driver;
        row.appendChild(label);

        const barContainer = document.createElement("div");
        barContainer.className = "gantt-stint-bar-container";

        driverStints.forEach(stint => {
            const stintBar = document.createElement("div");
            const start = stint.start_lap;
            const end = stint.end_lap;
            const length = end - start + 1;
            const widthPct = (length / totalLaps) * 100;
            
            stintBar.className = `gantt-stint-segment ${stint.compound.toLowerCase()}`;
            stintBar.style.width = `${widthPct}%`;
            stintBar.textContent = stint.compound.substring(0, 1);
            stintBar.title = `Stint ${stint.stint_number}: ${stint.compound} (Laps ${start}-${end}, Length: ${length})`;
            
            barContainer.appendChild(stintBar);
            
            // Add pit stop line at the end of stint (if not the last stint)
            if (stint.stint_number < driverStints.length) {
                const pitMarker = document.createElement("div");
                pitMarker.className = "gantt-pit-marker";
                const positionPct = (end / totalLaps) * 100;
                pitMarker.style.left = `${positionPct}%`;
                barContainer.appendChild(pitMarker);
            }
        });

        row.appendChild(barContainer);
        container.appendChild(row);
    });
}

// Update the Race Replay panel to a specific lap frame
function updateReplayFrame(lapNum) {
    const leaderboard = document.getElementById("leaderboard-list");
    leaderboard.innerHTML = "";

    const lapFrame = raceData.replay.find(r => r.lap === lapNum);
    if (!lapFrame) {
        leaderboard.innerHTML = "<div class='row-empty'>No data for this lap.</div>";
        return;
    }

    // Update displays
    document.getElementById("current-lap-num").textContent = lapNum;
    document.getElementById("lap-slider").value = lapNum;

    // Render driver rows
    lapFrame.drivers.forEach(driverState => {
        const driverRes = raceData.session_info.results.find(r => r.driver === driverState.driver) || {};
        
        const row = document.createElement("div");
        row.className = "driver-row";
        if (driverState.pitted) {
            row.classList.add("pitted-lap");
        }

        // Columns
        const colPos = document.createElement("div");
        colPos.className = "row-pos";
        colPos.textContent = driverState.position;

        const colCode = document.createElement("div");
        colCode.className = "row-code";
        colCode.textContent = driverState.driver;
        colCode.title = driverRes.full_name || driverState.driver;

        const colTeam = document.createElement("div");
        colTeam.className = "row-team";
        colTeam.textContent = driverRes.team || "N/A";

        const colTyre = document.createElement("div");
        colTyre.className = "row-tyre";
        const badge = document.createElement("span");
        badge.className = `tyre-badge ${driverState.compound.toLowerCase()}`;
        badge.textContent = driverState.compound.substring(0, 1);
        colTyre.appendChild(badge);

        const colAge = document.createElement("div");
        colAge.className = "row-age";
        colAge.textContent = `${driverState.tyre_life} Laps`;

        const colStatus = document.createElement("div");
        const statusSpan = document.createElement("span");
        statusSpan.className = "row-status-text";
        
        // Pit status or general status
        if (driverState.pitted) {
            statusSpan.className += " status-pit";
            statusSpan.textContent = "IN PIT";
        } else if (driverState.lap_time === null) {
            statusSpan.className += " status-retired";
            statusSpan.textContent = "OUT";
        } else {
            statusSpan.className += " status-active";
            // Display formatted lap time
            statusSpan.textContent = formatLapTime(driverState.lap_time);
        }
        colStatus.appendChild(statusSpan);

        row.appendChild(colPos);
        row.appendChild(colCode);
        row.appendChild(colTeam);
        row.appendChild(colTyre);
        row.appendChild(colAge);
        row.appendChild(colStatus);

        leaderboard.appendChild(row);
    });
}

// Format float seconds to F1 style mm:ss.fff
function formatLapTime(timeInSec) {
    if (!timeInSec || isNaN(timeInSec)) return "--:--.---";
    const mins = Math.floor(timeInSec / 60);
    const secs = (timeInSec % 60).toFixed(3);
    const paddedSecs = parseFloat(secs) < 10 ? "0" + secs : secs;
    if (mins > 0) {
        return `${mins}:${paddedSecs}`;
    }
    return secs;
}

// Start Race Replay looping
function startReplay() {
    if (isPlaying) return;
    isPlaying = true;
    
    document.getElementById("btn-play").disabled = true;
    document.getElementById("btn-pause").disabled = false;

    replayInterval = setInterval(() => {
        if (currentLap >= totalLaps) {
            pauseReplay();
            return;
        }
        currentLap++;
        updateReplayFrame(currentLap);
    }, playbackSpeed);
}

// Pause Race Replay
function pauseReplay() {
    isPlaying = false;
    if (replayInterval) {
        clearInterval(replayInterval);
        replayInterval = null;
    }
    document.getElementById("btn-play").disabled = false;
    document.getElementById("btn-pause").disabled = true;
}

// Reset Replay to lap 1
function resetReplay() {
    pauseReplay();
    currentLap = 1;
    updateReplayFrame(1);
}

// Render Tire Degradation Model Chart
function renderDegradationChart(selectedDriver) {
    const ctx = document.getElementById("degradation-chart").getContext("2d");
    
    if (degradationChart) {
        degradationChart.destroy();
    }

    const datasets = [];
    const compounds = ["SOFT", "MEDIUM", "HARD"];
    const compColors = {
        "SOFT": "rgba(239, 35, 60, 1)",
        "MEDIUM": "rgba(255, 209, 102, 1)",
        "HARD": "rgba(255, 255, 255, 1)"
    };
    const compBgColors = {
        "SOFT": "rgba(239, 35, 60, 0.4)",
        "MEDIUM": "rgba(255, 209, 102, 0.4)",
        "HARD": "rgba(255, 255, 255, 0.3)"
    };

    // 1. Process driver filtered scatter data points
    compounds.forEach(comp => {
        const modelData = raceData.degradation_curves[comp];
        if (!modelData) return;

        let points = [];
        
        if (selectedDriver === "ALL") {
            // Use aggregated compound data points
            points = modelData.data_points.map(p => ({ x: p.tyre_life, y: p.lap_time }));
        } else {
            // Extract raw clean laps for specific driver and compound
            const driverLaps = raceData.driver_laps[selectedDriver] || [];
            points = driverLaps
                .filter(l => l.compound === comp && !l.pitted && l.lap_time !== null)
                .map(l => ({ x: l.tyre_life, y: l.lap_time }));
        }

        // Add scatter dataset
        if (points.length > 0) {
            datasets.push({
                type: 'scatter',
                label: `${comp} Laps`,
                data: points,
                backgroundColor: compBgColors[comp],
                borderColor: compColors[comp],
                borderWidth: 1,
                pointRadius: 4,
                pointHoverRadius: 6,
                zIndex: 1
            });
        }

        // 2. Add regression trendline (Always show trendlines from model)
        const trend = modelData.trendline || [];
        if (trend.length > 0) {
            datasets.push({
                type: 'line',
                label: `${comp} Degradation Model`,
                data: trend.map(t => ({ x: t.tyre_life, y: t.lap_time })),
                borderColor: compColors[comp],
                borderWidth: 2,
                borderDash: [5, 5],
                fill: false,
                pointRadius: 0,
                lineTension: 0.1,
                zIndex: 2
            });
        }
    });

    // Populate the text info in the sidebar
    compounds.forEach(comp => {
        const key = comp.toLowerCase();
        const model = raceData.degradation_curves[comp];
        const displayEl = document.getElementById(`deg-${key}-val`);
        
        if (model) {
            displayEl.textContent = `+${model.slope.toFixed(3)}s`;
        } else {
            displayEl.textContent = "N/A";
        }
    });

    // Create chart
    degradationChart = new Chart(ctx, {
        data: {
            datasets: datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: 500
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        color: '#a0a5b1',
                        font: {
                            family: 'Outfit',
                            size: 11
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: Age ${context.raw.x} Laps -> Pace ${formatLapTime(context.raw.y)}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'linear',
                    title: {
                        display: true,
                        text: 'Tire Age (Laps)',
                        color: '#a0a5b1',
                        font: { family: 'Outfit', weight: 'bold' }
                    },
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#a0a5b1' }
                },
                y: {
                    type: 'linear',
                    title: {
                        display: true,
                        text: 'Lap Time (Seconds)',
                        color: '#a0a5b1',
                        font: { family: 'Outfit', weight: 'bold' }
                    },
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { 
                        color: '#a0a5b1',
                        callback: function(value) { return formatLapTime(value); }
                    }
                }
            }
        }
    });
}

// Update Undercut Strategy Simulation
function updateSimulation() {
    if (!raceData) return;

    // Get input values
    const leadDriver = document.getElementById("sim-driver-lead").value;
    const chaseDriver = document.getElementById("sim-driver-chase").value;
    const initialGap = parseFloat(document.getElementById("sim-current-gap-slider").value);
    const pitLap = parseInt(document.getElementById("sim-pit-lap-slider").value);
    const targetComp = document.querySelector(".btn-tire-selector.active").getAttribute("data-compound");
    const pitLoss = parseFloat(document.getElementById("sim-pit-loss-slider").value);
    const outlapPenalty = parseFloat(document.getElementById("sim-outlap-delta-slider").value);

    if (leadDriver === chaseDriver) {
        document.getElementById("sim-status-banner").className = "status-banner fail";
        document.getElementById("sim-status-banner").innerHTML = `
            <div class="banner-title"><i class="fa-solid fa-circle-xmark"></i> INVALID CONFIGURATION</div>
            <div class="banner-desc">Lead Driver and Chaser Driver must be different.</div>
        `;
        return;
    }

    // Get current compound models
    const leadLaps = raceData.driver_laps[leadDriver] || [];
    const chaseLaps = raceData.driver_laps[chaseDriver] || [];

    // Find compounds at simulation pit lap
    const leadLapState = leadLaps.find(l => l.lap === pitLap) || { compound: "MEDIUM", tyre_life: 15 };
    const leadCompound = leadLapState.compound;
    const leadTyreLife = leadLapState.tyre_life;

    const leadModel = raceData.degradation_curves[leadCompound];
    const targetModel = raceData.degradation_curves[targetComp];

    // Predict paces
    // Pace of Lead Driver stays out on current tires (further degradation)
    // Pace(L) = intercept + slope * age
    const leadSlope = leadModel ? leadModel.slope : 0.03;
    const targetSlope = targetModel ? targetModel.slope : 0.02;

    // Baseline paces at pit lap
    // Pace advantage: Lead on old tires vs Chase on fresh tires
    // Chase will pit on Lap L.
    // Laps to simulate: L-3 to L+4
    const simLaps = [];
    const gaps = []; // relative gap between Lead and Chase (positive means Lead is ahead)
    
    // We setup the gap history:
    // Lead is running at a stable pace. Chase starts at initialGap behind.
    // On Lap L: Chase pits. Chase's Lap time is increased by pitLoss. Lead stays out.
    // On Lap L+1: Chase is on fresh tires. Lead stays out. Chase out-lap is slower by outlapPenalty.
    // On Lap L+2: Lead pits. Lead's lap time is increased by pitLoss. Chase runs on fresh tires (age=2).
    // On Lap L+3: Lead is on fresh tires (age=1). Lead out-lap is slower by outlapPenalty. Chase runs on fresh tires (age=3).
    // On Lap L+4: Both on fresh tires.
    
    let currentRelativeGap = initialGap;
    const windowStart = pitLap - 3;
    const windowEnd = pitLap + 4;
    
    // For math display
    let mathLeadDeg = 0;
    let mathOutlapPace = 0;
    
    for (let l = windowStart; l <= windowEnd; l++) {
        if (l < 1) continue;
        
        simLaps.push(`Lap ${l}`);
        
        let leadLapTimeLoss = 0;
        let chaseLapTimeLoss = 0;

        // Predict paces based on tire age
        // Lead tyre age at lap l:
        const lAge = leadTyreLife + (l - pitLap);
        // Chase tyre age at lap l (if stayed out):
        // Note: Chase pits at Lap L. So on Lap L, Chase tyre age resets to 1 on next lap.
        
        // Normal pace difference
        let paceDiff = 0; // T_lead - T_chase
        
        if (l < pitLap) {
            // Before pit stops: assume stable gap (or historical drift)
            gaps.push(currentRelativeGap);
        } 
        else if (l === pitLap) {
            // Chase pits.
            chaseLapTimeLoss = pitLoss;
            currentRelativeGap = currentRelativeGap + chaseLapTimeLoss;
            gaps.push(currentRelativeGap);
        }
        else if (l === pitLap + 1) {
            // Chase is on fresh out-lap. Lead stays out.
            // Chase runs fresh compound. Lead is on old compound.
            // Delta pace = T_lead(old) - T_chase(fresh)
            const t_lead = (leadModel ? leadModel.intercept : 80) + leadSlope * (leadTyreLife + 1);
            const t_chase_fresh = (targetModel ? targetModel.intercept : 80) + targetSlope * 1;
            
            // Pace advantage for Chase (seconds faster per lap on fresh tires)
            const paceAdvantage = t_lead - t_chase_fresh;
            mathOutlapPace = paceAdvantage;
            mathLeadDeg = leadSlope * (leadTyreLife + 1);

            // Net change = Chase gets faster by paceAdvantage, but gets slower by outlap penalty
            currentRelativeGap = currentRelativeGap - paceAdvantage + outlapPenalty;
            gaps.push(currentRelativeGap);
        }
        else if (l === pitLap + 2) {
            // Lead pits. Chase continues.
            leadLapTimeLoss = pitLoss;
            // Lead loses pit time, Chase runs normally
            currentRelativeGap = currentRelativeGap - leadLapTimeLoss;
            
            // Chase runs lap 2 on fresh tires
            const t_lead_old = (leadModel ? leadModel.intercept : 80) + leadSlope * (leadTyreLife + 2);
            const t_chase_fresh = (targetModel ? targetModel.intercept : 80) + targetSlope * 2;
            const paceAdvantage = t_lead_old - t_chase_fresh;
            currentRelativeGap = currentRelativeGap - paceAdvantage;
            
            gaps.push(currentRelativeGap);
        }
        else if (l === pitLap + 3) {
            // Lead is on out-lap on fresh tires. Chase continues.
            // Lead has out-lap penalty.
            // Paces: Both on fresh tires (Lead age=1, Chase age=3)
            const t_lead_fresh = (targetModel ? targetModel.intercept : 80) + targetSlope * 1;
            const t_chase_fresh = (targetModel ? targetModel.intercept : 80) + targetSlope * 3;
            const paceAdvantage = t_lead_fresh - t_chase_fresh; // should be slightly negative or 0
            
            // Lead gets out-lap penalty
            currentRelativeGap = currentRelativeGap + outlapPenalty + paceAdvantage;
            gaps.push(currentRelativeGap);
        }
        else {
            // Both on fresh tires, running normal paces
            const t_lead_fresh = (targetModel ? targetModel.intercept : 80) + targetSlope * (l - (pitLap + 2));
            const t_chase_fresh = (targetModel ? targetModel.intercept : 80) + targetSlope * (l - pitLap);
            const paceAdvantage = t_lead_fresh - t_chase_fresh;
            currentRelativeGap = currentRelativeGap + paceAdvantage;
            gaps.push(currentRelativeGap);
        }
    }

    // Final gap is the gap after both pit stops have stabilized (Lap L+3)
    const finalGap = gaps[gaps.length - 2]; // Lap L+3 value
    const undercutSucceeded = finalGap < 0;

    // Update Status Banner
    const banner = document.getElementById("sim-status-banner");
    if (undercutSucceeded) {
        banner.className = "status-banner success";
        banner.innerHTML = `
            <div class="banner-title"><i class="fa-solid fa-circle-check"></i> UNDERCUT SUCCESSFUL</div>
            <div class="banner-desc">Driver ${chaseDriver} will emerge ahead of Driver ${leadDriver} by <strong>${Math.abs(finalGap).toFixed(2)} seconds</strong>.</div>
        `;
    } else {
        banner.className = "status-banner fail";
        banner.innerHTML = `
            <div class="banner-title"><i class="fa-solid fa-circle-xmark"></i> UNDERCUT FAILED</div>
            <div class="banner-desc">Driver ${chaseDriver} remains behind Driver ${leadDriver} by <strong>${finalGap.toFixed(2)} seconds</strong>.</div>
        `;
    }

    // Update Math Breakdown table
    document.getElementById("math-initial-gap").textContent = `${initialGap.toFixed(2)}s`;
    document.getElementById("math-pit-loss").textContent = `-${pitLoss.toFixed(2)}s`;
    document.getElementById("math-outlap-pace").textContent = `+${mathOutlapPace.toFixed(2)}s`;
    document.getElementById("math-warmup-penalty").textContent = `-${outlapPenalty.toFixed(2)}s`;
    document.getElementById("math-lead-deg").textContent = `+${mathLeadDeg.toFixed(2)}s`;
    
    const finalValEl = document.getElementById("math-final-gap");
    if (undercutSucceeded) {
        finalValEl.className = "text-success";
        finalValEl.textContent = `+${Math.abs(finalGap).toFixed(2)}s (Ahead)`;
    } else {
        finalValEl.className = "text-danger";
        finalValEl.textContent = `-${finalGap.toFixed(2)}s (Behind)`;
    }

    // Strategic recommendation text
    const recText = document.getElementById("strategy-recommendation-text");
    if (undercutSucceeded) {
        recText.textContent = `Driver ${chaseDriver} should execute the undercut on Lap ${pitLap}. The tire pace delta on new ${targetComp}s (+${mathOutlapPace.toFixed(2)}s/lap) is strong enough to overcome the pit loss and out-lap warming penalty, gaining a net position. Driver ${leadDriver} must pit immediately on Lap ${pitLap + 1} to cover this threat, or they will lose the position.`;
    } else {
        recText.textContent = `Driver ${chaseDriver} should NOT attempt the undercut on Lap ${pitLap}. The gap of ${initialGap.toFixed(2)}s is too large to overcome, and Driver ${chaseDriver} would emerge behind by ${finalGap.toFixed(2)}s. Driver ${chaseDriver} should extend their stint (overcut strategy) to build a tire age advantage for the final stages of the race.`;
    }

    // Render/Update simulation line chart
    renderOptimizerChart(simLaps, gaps);
}

// Render the Optimizer Gap Chart
function renderOptimizerChart(labels, gapData) {
    const ctx = document.getElementById("optimizer-gap-chart").getContext("2d");

    if (optimizerChart) {
        optimizerChart.destroy();
    }

    optimizerChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Gap (Lead vs Chaser)',
                data: gapData,
                borderColor: function(context) {
                    // Make line red when chaser is behind (gap > 0) and green when ahead (gap < 0)
                    const index = context.dataIndex;
                    const val = context.dataset.data[index];
                    return val < 0 ? 'rgba(0, 230, 118, 1)' : 'rgba(225, 6, 0, 1)';
                },
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                borderWidth: 3,
                segment: {
                    borderColor: ctx => ctx.p0.parsed.y < 0 && ctx.p1.parsed.y < 0 ? 'rgba(0, 230, 118, 1)' : 'rgba(225, 6, 0, 1)'
                },
                fill: false,
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const val = context.raw;
                            if (val < 0) {
                                return `Chaser leads by ${Math.abs(val).toFixed(2)}s`;
                            } else {
                                return `Lead leads by ${val.toFixed(2)}s`;
                            }
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#a0a5b1', font: { family: 'Outfit' } }
                },
                y: {
                    grid: { 
                        color: function(context) {
                            if (context.tick.value === 0) return 'rgba(255, 255, 255, 0.4)'; // Highlight the 0 crossing line
                            return 'rgba(255,255,255,0.05)';
                        }
                    },
                    ticks: { color: '#a0a5b1' },
                    title: {
                        display: true,
                        text: 'Gap (Seconds)',
                        color: '#a0a5b1',
                        font: { family: 'Outfit', weight: 'bold' }
                    }
                }
            }
        }
    });
}
