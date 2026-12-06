// Installer order. Each entry is guarded: a failing area disables itself and
// reports to diagnostics; the rest of the simulation still boots.
import { installForecourt } from './world/forecourt/index.js';
import { installBuildings } from './world/buildings/index.js';
import { installShaheen } from './world/shaheen.js';
import { installEVHub } from './world/evhub.js';
import { installFlora } from './world/flora/index.js';
import { installPark } from './world/park/index.js';
import { installYardLights } from './world/yardlights.js';
import { installTraffic } from './traffic/index.js';
import { installPeople } from './people/index.js';
import { installDigital } from './digital/index.js';
import { installVehicles } from './vehicles/index.js';
import { installAudio } from './audio/index.js';
import { installExhibit } from './exhibit/index.js';

export const INSTALLERS = [
  ['forecourt', 'Raising the dendriform canopy', installForecourt],
  ['buildings', 'Fitting out Shop Stop, VIBE Café and AutoCare', installBuildings],
  ['shaheen', 'Lighting PSO Shaheen', installShaheen],
  ['evhub', 'Energising the EV hub', installEVHub],
  ['flora', 'Planting neem, gulmohar and the park', installFlora],
  ['park', 'Filling the lake at PSO Bagh', installPark],
  ['yardlights', 'Wiring the yard lights', installYardLights],
  ['traffic', 'Opening the Hyderabad road', installTraffic],
  ['people', 'Staff arriving for the shift', installPeople],
  ['digital', 'Booting kiosks, screens and the PSO app', installDigital],
  ['vehicles', 'Fuelling the cars and the drone', installVehicles],
  ['audio', 'Tuning koels, crickets and music', installAudio],
  ['exhibit', 'Preparing the capstone exhibition', installExhibit],
];
