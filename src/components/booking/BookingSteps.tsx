import { Step, Stepper } from '@astryxdesign/core/Stepper';

export type BookingStepsProps = {
  label: string;
  steps: string[];
  /** 0-based index of the current step. */
  current: number;
};

/** Progress through the booking. On narrow screens it folds to the current step's name. */
export function BookingSteps({ label, steps, current }: BookingStepsProps) {
  return (
    <Stepper
      activeStep={current}
      label={label}
      density="compact"
      horizontalOptions={{ minimumStepWidth: 112, collapsedVariant: 'hiddenLabel' }}
    >
      {steps.map((s, i) => (
        <Step key={s} step={i} label={s} />
      ))}
    </Stepper>
  );
}
