// CSS Modules
declare module "*.css" {
  const content: { [className: string]: string };
  export default content;
}

// SCSS Modules
declare module "*.scss" {
  const content: { [className: string]: string };
  export default content;
}

// Sass Modules
declare module "*.sass" {
  const content: { [className: string]: string };
  export default content;
}

// Less Modules
declare module "*.less" {
  const content: { [className: string]: string };
  export default content;
}

// Style imports (for side-effect imports like globals.css)
declare module "*.module.css" {
  const classes: { [key: string]: string };
  export default classes;
}

declare module "*.module.scss" {
  const classes: { [key: string]: string };
  export default classes;
}

// Image imports
declare module "*.png" {
  const src: string;
  export default src;
}

declare module "*.jpg" {
  const src: string;
  export default src;
}

declare module "*.jpeg" {
  const src: string;
  export default src;
}

declare module "*.svg" {
  const src: string;
  export default src;
}

declare module "*.gif" {
  const src: string;
  export default src;
}

declare module "*.webp" {
  const src: string;
  export default src;
}

declare module "*.ico" {
  const src: string;
  export default src;
}

// Font imports
declare module "*.woff" {
  const src: string;
  export default src;
}

declare module "*.woff2" {
  const src: string;
  export default src;
}

declare module "*.ttf" {
  const src: string;
  export default src;
}

declare module "*.otf" {
  const src: string;
  export default src;
}

declare module "*.eot" {
  const src: string;
  export default src;
}

// The embedded admin SPA (admin-app/src) is a separately-versioned codebase
// bundled at runtime purely via the webpack alias in next.config.ts, not via
// a tsconfig path mapping. Keeping "@admin/*" out of "paths" stops tsc from
// walking hundreds of files in that other codebase during portal type-checks;
// this shim types every "@admin/*" import as `any` so portal code still
// compiles against it.
declare module "@admin/*";
