/** Оба режима лежат в разметке, видимый выбирает data-translit-mode на родителе. */
export function Translit({ full, simple }: { full: string; simple: string }) {
  return (
    <span className="translit">
      <span className="translit-full">{full}</span>
      <span className="translit-simple">{simple}</span>
    </span>
  );
}
