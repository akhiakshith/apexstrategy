import os
import sys
import json
import argparse
import numpy as np
import pandas as pd
import fastf1

# Force non-interactive matplotlib backend
import matplotlib
matplotlib.use('Agg')

def parse_args():
    parser = argparse.ArgumentParser(description="Fetch and process F1 session data.")
    parser.add_argument("--year", type=int, default=2024, help="Year of the Grand Prix")
    parser.add_argument("--gp", type=str, default="Monaco", help="GP name (e.g. Monaco, Silverstone)")
    parser.add_argument("--session", type=str, default="R", help="Session type (R for Race)")
    return parser.parse_args()

def setup_cache():
    # Cache directory inside the project folder
    cache_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "cache"))
    os.makedirs(cache_dir, exist_ok=True)
    fastf1.Cache.enable_cache(cache_dir)
    print(f"FastF1 cache enabled at: {cache_dir}")
    return cache_dir

def clean_time(val):
    """Convert Timedelta to float seconds, or None if null."""
    if pd.isna(val):
        return None
    if isinstance(val, pd.Timedelta):
        return val.total_seconds()
    return float(val)

def clean_nans(obj):
    if isinstance(obj, dict):
        return {k: clean_nans(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [clean_nans(x) for x in obj]
    elif isinstance(obj, float):
        if np.isnan(obj) or np.isinf(obj):
            return None
        return obj
    elif isinstance(obj, np.integer):
        return int(obj)
    elif isinstance(obj, np.floating):
        if np.isnan(obj) or np.isinf(obj):
            return None
        return float(obj)
    elif isinstance(obj, np.ndarray):
        return clean_nans(obj.tolist())
    else:
        return obj

def process_session(year, gp, session_type):
    print(f"Loading session: {year} {gp} {session_type}...")
    session = fastf1.get_session(year, gp, session_type)
    session.load(laps=True, telemetry=False, weather=False, messages=False)
    
    gp_name = session.event['EventName']
    print(f"Loaded: {gp_name}")
    
    # Process Results
    results_list = []
    for idx, row in session.results.iterrows():
        # Get driver metadata
        results_list.append({
            "driver": row['Abbreviation'],
            "number": int(row['DriverNumber']),
            "full_name": row['FullName'],
            "team": row['TeamName'],
            "grid_position": int(row['GridPosition']),
            "finish_position": int(row['Position']) if not pd.isna(row['Position']) else None,
            "points": float(row['Points']),
            "status": row['Status']
        })
    
    # Process Laps
    laps = session.laps
    if laps.empty:
        raise ValueError("No laps found for this session.")
        
    # Standardize column types
    laps['LapTime_s'] = laps['LapTime'].apply(clean_time)
    laps['PitInTime_s'] = laps['PitInTime'].apply(clean_time)
    laps['PitOutTime_s'] = laps['PitOutTime'].apply(clean_time)
    laps['Sector1Time_s'] = laps['Sector1Time'].apply(clean_time)
    laps['Sector2Time_s'] = laps['Sector2Time'].apply(clean_time)
    laps['Sector3Time_s'] = laps['Sector3Time'].apply(clean_time)
    
    # Sort laps for safety
    laps = laps.sort_values(by=['Driver', 'LapNumber'])
    
    # Extract Stints
    # Stints can be aggregated from laps by finding changes in Stint number
    drivers = laps['Driver'].unique()
    stints_dict = {}
    
    for driver in drivers:
        d_laps = laps[laps['Driver'] == driver]
        d_stints = []
        # Group by Stint column
        for stint_num, group in d_laps.groupby('Stint'):
            if group.empty:
                continue
            compound = group['Compound'].iloc[0]
            start_lap = int(group['LapNumber'].min())
            end_lap = int(group['LapNumber'].max())
            stint_length = int(len(group))
            # Determine if this stint started with a new tyre
            fresh = bool(group['FreshTyre'].iloc[0]) if 'FreshTyre' in group.columns else True
            
            d_stints.append({
                "stint_number": int(stint_num),
                "compound": str(compound).upper(),
                "start_lap": start_lap,
                "end_lap": end_lap,
                "length": stint_length,
                "fresh": fresh
            })
        stints_dict[driver] = d_stints
        
    # Analyze Pit Stops and calculate Pit Loss
    # A pit stop is identified by a lap where PitInTime is not null, or the subsequent lap where PitOutTime is not null.
    # In-lap is Lap L (where PitInTime is not null). Out-lap is Lap L+1 (where PitOutTime is not null).
    pit_stops = []
    pit_loss_times = []
    
    for idx, row in laps[~laps['PitInTime_s'].isna()].iterrows():
        driver = row['Driver']
        lap_num = int(row['LapNumber'])
        pit_lap_time = row['LapTime_s']
        
        # Out-lap is usually the next lap
        out_lap = laps[(laps['Driver'] == driver) & (laps['LapNumber'] == lap_num + 1)]
        out_lap_time = out_lap['LapTime_s'].iloc[0] if not out_lap.empty else None
        
        # Check standard lap times around this stop for comparison
        # Find clean green flag laps before and after the pit stop for this driver
        normal_laps = laps[
            (laps['Driver'] == driver) & 
            (laps['TrackStatus'] == '1') & 
            (laps['PitInTime_s'].isna()) & 
            (laps['PitOutTime_s'].isna()) &
            (laps['LapNumber'] < lap_num)
        ]
        
        # Take the median of 3 laps prior to the pit stop as the baseline pace
        baseline_pace = normal_laps['LapTime_s'].tail(3).median() if len(normal_laps) >= 1 else None
        
        pit_duration = None
        # FastF1 has a pitstop duration if we can find it or compute it
        # Try to get pitstop duration (which is just the physical stop time, e.g. ~2.5s-4.0s)
        # Note: in modern FastF1, pit stop duration is not always populated unless we join telemetry.
        # But we can approximate it or use lap times.
        
        # Calculate total loss: (In-Lap Time + Out-Lap Time) - 2 * baseline_pace
        loss = None
        if pit_lap_time and out_lap_time and baseline_pace:
            loss = (pit_lap_time + out_lap_time) - (2 * baseline_pace)
            # Cap loss to reasonable F1 values (between 15 and 35 seconds) to avoid SC distortions
            if 12.0 < loss < 40.0:
                pit_loss_times.append(loss)
                
        pit_stops.append({
            "driver": driver,
            "lap": lap_num,
            "in_lap_time": pit_lap_time,
            "out_lap_time": out_lap_time,
            "loss_seconds": loss
        })
        
    # Average pit lane loss time (defaults to 22.0 seconds if cannot be computed)
    avg_pit_loss = float(np.median(pit_loss_times)) if pit_loss_times else 22.0
    print(f"Calculated average pit loss: {avg_pit_loss:.2f} seconds")
    
    # Model Tire Degradation
    # We want to fit a line for TyreLife vs LapTime per compound
    # Clean laps: green flags, no pit in/out, and no extreme pace outliers
    clean_laps_mask = (
        (laps['TrackStatus'] == '1') & 
        (laps['PitInTime_s'].isna()) & 
        (laps['PitOutTime_s'].isna()) &
        (~laps['LapTime_s'].isna())
    )
    clean_laps = laps[clean_laps_mask].copy()
    
    # Filter out outliers globally per driver per compound (more than 1.5 * IQR)
    cleaned_laps_list = []
    for (driver, compound), group in clean_laps.groupby(['Driver', 'Compound']):
        if len(group) < 3:
            cleaned_laps_list.append(group)
            continue
        q1 = group['LapTime_s'].quantile(0.25)
        q3 = group['LapTime_s'].quantile(0.75)
        iqr = q3 - q1
        lower_bound = q1 - 1.5 * iqr
        upper_bound = q3 + 1.5 * iqr
        filtered_group = group[(group['LapTime_s'] >= lower_bound) & (group['LapTime_s'] <= upper_bound)]
        cleaned_laps_list.append(filtered_group)
        
    if cleaned_laps_list:
        clean_laps = pd.concat(cleaned_laps_list)
    
    compounds = clean_laps['Compound'].unique()
    degradation_models = {}
    
    # Fit models per compound
    for comp in compounds:
        comp_str = str(comp).upper()
        if comp_str not in ["SOFT", "MEDIUM", "HARD", "INTERMEDIATE", "WET"]:
            continue
            
        comp_laps = clean_laps[clean_laps['Compound'] == comp]
        if len(comp_laps) < 10:
            continue
            
        # Group by TyreLife to find the average lap time per tyre age
        life_groups = comp_laps.groupby('TyreLife')['LapTime_s'].agg(['median', 'count']).reset_index()
        # Filter out tyre ages with very few data points to keep the curve clean
        life_groups = life_groups[life_groups['count'] >= 2]
        
        x = life_groups['TyreLife'].values
        y = life_groups['median'].values
        
        if len(x) >= 3:
            # Fit linear model: LapTime = Slope * TyreLife + Intercept
            slope, intercept = np.polyfit(x, y, 1)
            
            # Generate trendline points
            x_trend = np.arange(1, int(x.max()) + 5)
            y_trend = slope * x_trend + intercept
            
            degradation_models[comp_str] = {
                "slope": float(slope),
                "intercept": float(intercept),
                "data_points": [
                    {"tyre_life": int(life), "lap_time": float(time)} 
                    for life, time in zip(x, y)
                ],
                "trendline": [
                    {"tyre_life": int(life), "lap_time": float(time)}
                    for life, time in zip(x_trend, y_trend)
                ]
            }
            print(f"Degradation for {comp_str}: +{slope:.4f}s per lap (Base pace: {intercept:.2f}s)")

    # Compile Race Replay Lap-by-Lap History
    # We want a chronologically sorted history of the race by lap.
    total_laps_race = int(laps['LapNumber'].max())
    replay_data = []
    
    # For each lap, list the drivers and their status
    for lap_idx in range(1, total_laps_race + 1):
        lap_laps = laps[laps['LapNumber'] == lap_idx]
        if lap_laps.empty:
            continue
            
        driver_statuses = []
        # Sort by Position
        lap_laps_sorted = lap_laps.sort_values(by='Position')
        
        leader_time = None
        for i, row in lap_laps_sorted.iterrows():
            pos = int(row['Position']) if not pd.isna(row['Position']) else None
            driver = row['Driver']
            comp = str(row['Compound']).upper()
            tyre_life = int(row['TyreLife']) if not pd.isna(row['TyreLife']) else 1
            lap_time = row['LapTime_s']
            
            # Calculate gap to leader or accumulated times
            # FastF1 has a LapStartTime or SessionTime we can use
            # Let's write the cumulative lap time, or just relative position
            # We can use the Position directly for drawing the replay!
            # We also record if they pitted on this lap
            pitted = not pd.isna(row['PitInTime_s'])
            
            driver_statuses.append({
                "driver": driver,
                "position": pos,
                "compound": comp,
                "tyre_life": tyre_life,
                "lap_time": lap_time,
                "pitted": pitted
            })
            
        replay_data.append({
            "lap": lap_idx,
            "drivers": driver_statuses
        })
        
    # Get general track info
    total_laps_recorded = int(laps['LapNumber'].max())
    
    # Driver detailed lap lists for the charts
    driver_laps_data = {}
    for driver in drivers:
        d_laps = laps[laps['Driver'] == driver].sort_values(by='LapNumber')
        driver_laps_data[driver] = [
            {
                "lap": int(row['LapNumber']),
                "lap_time": row['LapTime_s'],
                "compound": str(row['Compound']).upper(),
                "tyre_life": int(row['TyreLife']) if not pd.isna(row['TyreLife']) else 1,
                "position": int(row['Position']) if not pd.isna(row['Position']) else None,
                "sector_1": row['Sector1Time_s'],
                "sector_2": row['Sector2Time_s'],
                "sector_3": row['Sector3Time_s'],
                "pitted": not pd.isna(row['PitInTime_s'])
            }
            for idx, row in d_laps.iterrows()
        ]

    # Save to a structured dict
    data_payload = {
        "session_info": {
            "gp_name": gp_name,
            "year": int(year),
            "total_laps": total_laps_recorded,
            "avg_pit_loss": avg_pit_loss,
            "results": results_list
        },
        "stints": stints_dict,
        "pit_stops": pit_stops,
        "degradation_curves": degradation_models,
        "replay": replay_data,
        "driver_laps": driver_laps_data
    }
    
    # Save output to JSON
    output_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "dashboard", "data"))
    os.makedirs(output_dir, exist_ok=True)
    filename = f"{year}_{gp.lower()}.json"
    filepath = os.path.join(output_dir, filename)
    
    cleaned_payload = clean_nans(data_payload)
    with open(filepath, "w") as f:
        json.dump(cleaned_payload, f, indent=2)
        
    print(f"Successfully exported data to: {filepath}")
    print(f"File size: {os.path.getsize(filepath) / 1024 / 1024:.2f} MB")

if __name__ == "__main__":
    args = parse_args()
    setup_cache()
    try:
        process_session(args.year, args.gp, args.session)
    except Exception as e:
        print(f"Error processing session: {e}", file=sys.stderr)
        import traceback
        traceback.print_exc()
        sys.exit(1)
