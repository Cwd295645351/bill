const path = require("path")
const concurrently = require("concurrently")

const root = path.join(__dirname, "..")

const { result } = concurrently(
  [
    {
      command: "pnpm run dev",
      name: "pc",
      cwd: path.join(root, "frontend"),
      prefixColor: "blue",
    },
    {
      command: "pnpm run dev",
      name: "server",
      cwd: path.join(root, "server"),
      prefixColor: "green",
    },
    {
      command: "pnpm run dev",
      name: "h5",
      cwd: path.join(root, "mobile-h5"),
      prefixColor: "magenta",
    },
  ],
  {
    prefix: "name",
    killOthersOn: ["failure"],
  }
)

result.catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})
