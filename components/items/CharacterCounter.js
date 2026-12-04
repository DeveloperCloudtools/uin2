export default function CharacterCounter({ value, maxLength }) {
  const length = value.length;
  let color = "text-gray-500";
  if (length > maxLength || length >= maxLength * 0.9) {
    color = "text-red-600";
  } else if (length >= maxLength * 0.8) {
    color = "text-orange-500";
  }

  return (
    <span className={`self-end text-xs ${color}`}>
      <b>
        {length}/{maxLength}  
      </b>
    </span>
  );
}
