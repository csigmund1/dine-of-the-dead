-- Run by clean-set-pieces.ts, in Aseprite: makes one layered, indexed file per furniture piece.
-- Job: { palette = { hex, … }, files = { { tag, out, layers = { { name, png }, … } }, … } }
local handle = io.open(app.params.job)
local job = json.decode(handle:read("a"))
handle:close()

local indexOf = {}
local palette = Palette(#job.palette + 1)
palette:setColor(0, Color { r = 0, g = 0, b = 0, a = 0 })
for i, hex in ipairs(job.palette) do
  local n = tonumber(hex, 16)
  palette:setColor(i, Color { r = n >> 16, g = (n >> 8) & 255, b = n & 255, a = 255 })
  indexOf[hex] = i
end

local pc = app.pixelColor
for _, file in ipairs(job.files) do
  local sprite = Sprite(48, 64, ColorMode.INDEXED)
  sprite:setPalette(palette)
  sprite.transparentColor = 0
  local first = sprite.layers[1]
  for _, layer in ipairs(file.layers) do
    local picture = Image { fromFile = layer.png } or error("cannot read " .. layer.png)
    local image = Image(48, 64, ColorMode.INDEXED)
    image:clear(0)
    for y = 0, 63 do for x = 0, 47 do
      local p = picture:getPixel(x, y)
      if pc.rgbaA(p) > 0 then
        local hex = string.format("%02x%02x%02x", pc.rgbaR(p), pc.rgbaG(p), pc.rgbaB(p))
        image:drawPixel(x, y, indexOf[hex] or error("#" .. hex .. " is not in the palette"))
      end
    end end
    local made = sprite:newLayer()
    made.name = layer.name
    sprite:newCel(made, 1, image, Point(0, 0))
  end
  sprite:deleteLayer(first)
  sprite:newTag(1, 1).name = file.tag
  sprite:newSlice(Rectangle(24, 52, 1, 1)).name = "anchor"
  sprite:saveAs(file.out)
  sprite:close()
end
print("done")
