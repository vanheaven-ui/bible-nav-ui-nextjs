const PageBackground = () => (
  <>
    <div
      className="absolute inset-0 -z-20 bg-cover bg-center"
      style={{ backgroundImage: "url('/images/parchment-bg.webp')" }}
    />
    <div className="absolute inset-0 -z-10 bg-parchment/85" />
    <div className="absolute inset-0 -z-0 pointer-events-none">
      <div className="absolute top-1/4 left-1/3 w-[30vw] h-[30vw] rounded-full bg-gold/25 blur-[120px]" />
      <div className="absolute bottom-1/4 right-1/3 w-[35vw] h-[35vw] rounded-full bg-crimson/25 blur-[150px]" />
    </div>
  </>
);

export default PageBackground;
