import React from "react";
import timeline from "../public/audio/timeline.json";
import { Explainer, type Timeline } from "./mx";
import { SCRIPT } from "./script";
import { World } from "./world/World";

export const MainVideo: React.FC = () => <Explainer timeline={timeline as unknown as Timeline} script={SCRIPT} world={World} />;
