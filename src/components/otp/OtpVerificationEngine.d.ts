import type { MotionOptions, MotionController } from "./motion-runtime";
export type OtpVerificationOptions = MotionOptions & {
  verify: (code: string) => Promise<boolean>;
  onSuccess: () => void;
};
export function mountOtpVerification(
  target: HTMLElement,
  options: OtpVerificationOptions,
): MotionController;
