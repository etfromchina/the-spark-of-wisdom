# The Spark of Wisdom

An open-ended life simulation about whether simple organisms can evolve adaptive intelligence under balanced environmental pressure.

![The Spark of Wisdom preview](project/assets/preview.png)

## What This Is

The Spark of Wisdom is not designed as a traditional win-or-lose game. It is an evolving simulation where small agents survive, learn, reproduce, mutate, split into species, and leave descendants inside a changing world.

The core question is:

> Can wisdom emerge when life is neither killed too quickly nor allowed to prosper too easily?

The current world uses river civilization as its main pressure model. A river brings food, flood risk, silt recovery, drought, shifting banks, solar stress, crowding, and species-level trauma. The goal is to create a loop where pressure produces behavioral differences, behavior affects survival and reproduction, and inherited strategy changes across generations.

## Current Features

- Neural-network driven organisms with mutable genes.
- Reproduction, mutation, inheritance, species classification, and extinction tracking.
- A dynamic river system with fertile, flood, silt, and drought phases.
- Slow river course drift so the best habitat is not permanently fixed.
- Solar intensity cycles that can turn distance from the river into heat stress.
- Population crowding and resource depletion to prevent effortless prosperity.
- Trauma telemetry for population crash, species crash, energy crash, recovery state, and exposure.
- Exportable JSON logs for later analysis.
- Single-file build available at `project/wisdom-evolution.html` and `deploy/index.html`.

## Run Locally

From the project root:

```bash
cd project
python -m http.server 8000 --bind 127.0.0.1
```

Then open:

```text
http://127.0.0.1:8000/wisdom-evolution.html
```

You can also open `project/index.html` through the same local server during development.

## Reading The Simulation

The right-side panel shows the current population, wisdom score, species count, environmental pressure, solar state, and trauma state.

The browser console emits structured logs like:

```text
[evolution] {...}
```

Important fields include:

- `population`: current living organisms.
- `livingSpecies`: species still represented by living members.
- `maxGeneration`: deepest generation reached.
- `collectiveWisdom`: aggregate wisdom estimate.
- `pressure.phase`: fertile, flood, silt, or drought.
- `pressure.solar`: current sunlight stress.
- `averageTraumaExposure`: current inherited and recent pressure burden.
- `trauma.score`: how severe the current population/species/energy crash is.
- `trauma.state`: recovered, recovering, or trauma.

## Project Structure

```text
project/
  index.html                  Development entry
  wisdom-evolution.html       Single-file build
  assets/preview.png          README preview image
  js/
    adaptive-pressure.js      River, flood, drought, solar, crowding pressure
    evolution.js              Reproduction, inheritance, generation tracking
    telemetry.js              Evolution logs and trauma metrics
    wisdom.js                 Collective wisdom scoring
    species.js                Species classification and extinction
deploy/
  index.html                  Deployable single-file build
SPEC.md                       Original concept/spec notes
```

## Development Notes

After changing files under `project/js`, sync the single-file builds:

```bash
node -e "const fs=require('fs'),path=require('path');const root=process.cwd(),project=path.join(root,'project');let html=fs.readFileSync(path.join(project,'index.html'),'utf8');html=html.replace(/<script src=\"js\\/([^\\\"]+)\"><\\/script>/g,(_,file)=>{const js=fs.readFileSync(path.join(project,'js',file),'utf8');return `<script>\\n// ===== ${file} =====\\n${js}\\n</script>`});fs.writeFileSync(path.join(project,'wisdom-evolution.html'),html);fs.writeFileSync(path.join(root,'deploy','index.html'),html)"
```

Run a quick syntax check:

```bash
for f in project/js/*.js; do node --check "$f"; done
```

On Windows PowerShell:

```powershell
Get-ChildItem .\project\js -Filter *.js | ForEach-Object { node --check $_.FullName }
```

## Philosophy

The simulation is being tuned around one principle:

> Environment pressure -> behavior difference -> survival/reproduction difference -> inherited strategy -> observable adaptation.

The most important future work is not adding more decorative systems. It is making memory, migration, cooperation, and recovery matter more deeply across generations.
