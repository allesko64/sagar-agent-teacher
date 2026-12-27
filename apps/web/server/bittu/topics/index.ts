import type { TopicId } from "../../../bittu/contract";
import type { Topic } from "../types";
import { loops } from "./loops";

export const topics: Record<TopicId, Topic> = { loops };
