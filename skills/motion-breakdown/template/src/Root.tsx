import React from "react";
import { Composition } from "remotion";
import { breakdownFrames } from "./mb";
import { MainVideo } from "./MainVideo";
import { SCRIPT } from "./script";

export const RemotionRoot: React.FC = () => (
  <Composition id="MainVideo" component={MainVideo} durationInFrames={breakdownFrames(SCRIPT)} fps={SCRIPT.fps ?? 30} width={1080} height={1920} />
);
