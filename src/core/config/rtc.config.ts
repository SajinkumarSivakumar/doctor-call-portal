export const RTC_CONFIGURATION: RTCConfiguration = {
  iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }

  ],
  iceCandidatePoolSize: 4,
  bundlePolicy: 'max-bundle'
};

export const MEDIA_CONSTRAINTS: MediaStreamConstraints = {
  video: {
    width: { ideal: 1280, max: 1280 },
    height: { ideal: 720, max: 720 },
    frameRate: { ideal: 24, max: 30 }
  },
  audio: {
    echoCancellation: { ideal: true },
    noiseSuppression: { ideal: true },
    autoGainControl: { ideal: true },
    channelCount: { ideal: 1 },
    sampleRate: { ideal: 48000 }
  }
};

export function logAudioProcessing(stream: MediaStream, label: string): void {
  const track = stream.getAudioTracks()[0];
  if (!track) return;

  const settings: any = track.getSettings();
  console.log(`[${label}] Audio settings:`, {
    echoCancellation: settings.echoCancellation,
    noiseSuppression: settings.noiseSuppression,
    autoGainControl: settings.autoGainControl
  });
}

export async function applyVideoQuality(pc: RTCPeerConnection, maxBitrate = 1200000): Promise<void> {
  for (const sender of pc.getSenders()) {
    if (sender.track?.kind !== 'video') continue;

    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings[0].maxBitrate = maxBitrate;
    (params as any).degradationPreference = 'balanced';

    try {
      await sender.setParameters(params);
    } catch (error) {
      console.warn('setParameters failed:', error);
    }
  }
}