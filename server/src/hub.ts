import { linkConfig } from './spidiLink';

/** only the exact word opens the game to the internet: a typing error must not */
export const lanOnly = (env: NodeJS.ProcessEnv) => env.LAN_ONLY !== 'off';

/** Address and key of the Spidi Hub, null without one. It knows the names of the family: no hub for a game that is open to the internet. */
export const hubConfig = (env: NodeJS.ProcessEnv) => (lanOnly(env) ? linkConfig(env) : null);
