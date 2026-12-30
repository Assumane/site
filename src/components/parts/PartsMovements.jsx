import MovementHistory from "@/components/parts/MovementHistory";

export default function PartsMovements({ movements, parts, equipment }) {
  return <MovementHistory movements={movements} parts={parts} equipment={equipment} />;
}