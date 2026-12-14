const path = require("path")
const concurrently = require("concurrently")

const root = path.join(__dirname, "..")
const packages = ["frontend", "server", "mobile-h5", "miniapp", "website"]

const { result } = concurrently(
  packages.map((name) => ({
    command: "pnpm install",
    name,
    cwd: path.join(root, name),
  })),
  { prefix: "name" }
)

result.catch((error) => {
  const failed = (error && error.commands) || []
  if (failed.length) {
    for (const item of failed) {
      if (item.exitCode) {
        console.error(`${item.name} 安装失败，退出码 ${item.exitCode}`)
      }
    }
  } else {
    console.error(error.message || error)
  }
  process.exit(1)
})
