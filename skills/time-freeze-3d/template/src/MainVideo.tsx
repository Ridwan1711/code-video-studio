import React from "react";
import { FilmVideo } from "./tf";
import { SCRIPT } from "./script";
import { Scene } from "./world/Scene";

export const MainVideo: React.FC = () => <FilmVideo script={SCRIPT} World={Scene} />;
