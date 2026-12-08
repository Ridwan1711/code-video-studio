import React from "react";
import { Composition } from "remotion";
import timeline from "../public/audio/timeline.json";
import { explainerFrames, type Timeline } from "./mx";
import { MainVideo } from "./MainVideo";
import { SCRIPT } from "./script";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="MainVideo"
    component={MainVideo}
    durationInFrames={explainerFrames(timeline as unknown as Timeline, SCRIPT)}
    fps={30}
    width={1080}
    height={1920}
  />
);
