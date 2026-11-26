const pages = [
  "Forecast lab",
  "Patterns",
  "Inventory",
  "Impact",
  "History",
  "Monitor",
  "Character",
  "Profile",
  "Settings",
  "Achievements",
  "Missions",
  "Tutorial",
];
export default function Artwork({ name }: { name: string }) {
  const index = pages.indexOf(name);
  if (index < 0) return null;
  return (
    <span className="artWindow" aria-hidden="true">
      <img
        alt=""
        src={index < 6 ? "/operations.png" : "/crew-art.png"}
        style={{
          left: index % 2 ? "-100%" : "0",
          top: -100 * Math.floor((index % 6) / 2) + "%",
        }}
      />
    </span>
  );
}
