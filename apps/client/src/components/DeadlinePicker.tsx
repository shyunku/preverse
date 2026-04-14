import type { DeadlineInput } from "../types";

type Props = {
  value: DeadlineInput;
  onChange: (next: DeadlineInput) => void;
};

export function DeadlinePicker({ value, onChange }: Props) {
  return (
    <div className="deadline-picker">
      <div className="section-heading">
        <span>도착 마감 시각</span>
        <small>이 시각 전에 도착해야 함</small>
      </div>
      <div className="deadline-inputs">
        <input
          type="date"
          value={value.date}
          onChange={(event) => onChange({ ...value, date: event.target.value })}
        />
        <input
          type="time"
          value={value.time}
          onChange={(event) => onChange({ ...value, time: event.target.value })}
        />
      </div>
    </div>
  );
}
