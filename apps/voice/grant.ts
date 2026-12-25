import { AccessToken } from "livekit-server-sdk";

const room = process.env.KURMA_PROBE_ROOM;
if (!room || !process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET)
  throw Error("Configure private probe credentials");
const token = new AccessToken(undefined, undefined, { identity: "kurma-tester", ttl: "2m" });
token.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true });
process.stdout.write(await token.toJwt());
