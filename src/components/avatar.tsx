type Props = {
  user: { firstName: string; photoUrl: string | null };
  size?: "sm" | "lg";
};

export function Avatar({ user, size = "sm" }: Props) {
  const cls = size === "lg" ? "size-14 text-xl" : "size-8 text-sm";
  if (user.photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={user.photoUrl} alt="" className={`${cls} shrink-0 rounded-full object-cover`} />;
  }
  return (
    <span className={`${cls} flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-medium text-accent`}>
      {user.firstName.slice(0, 1).toUpperCase()}
    </span>
  );
}
