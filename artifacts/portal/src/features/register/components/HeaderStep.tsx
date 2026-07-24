"use client";
interface HeaderStepProps {
  readonly title: string;
  readonly subtitle: string;
}

export default function HeaderStep({
  title,
  subtitle,
}: HeaderStepProps): JSX.Element {
  return (
    <div className="box-image">
      <div className="container max-w-screen-xl mx-auto text-center px-4">
        <h4 className="text-xl sm:text-2xl md:text-3xl font-bold text-white">{title}</h4>
        <h5
          className="text-md sm:text-lg md:text-xl mt-2 md:mt-4 text-white"
          style={{ whiteSpace: "pre-line" }}
        >
          {subtitle}
        </h5>
      </div>
    </div>
  );
}
