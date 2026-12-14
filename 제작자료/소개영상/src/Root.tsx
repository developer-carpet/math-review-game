import React from 'react';
import { Composition } from 'remotion';
import { Intro, TOTAL } from './Intro';

export const RemotionRoot: React.FC = () => (
  <Composition id="Intro" component={Intro} durationInFrames={TOTAL} fps={30} width={1920} height={1080} />
);
