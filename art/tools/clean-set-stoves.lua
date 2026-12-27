-- Run by clean-set-stoves.ts, in Aseprite. Makes one layered file per stove of the furniture sets
-- (docs/plans/furniture-sets.md). The bottom layer is PixelLab's picture, on the palette and cut to
-- the box; over it lie a clean outline, the evened cooktop and any repairs to the front.
-- Job: { palette = { hex, … }, box = png, stoves = { { set, base, out }, … } }
local handle = io.open(app.params.job)
local job = json.decode(handle:read("a"))
handle:close()

local indexOf, hexOf = {}, {}
local palette = Palette(#job.palette + 1)
palette:setColor(0, Color { r = 0, g = 0, b = 0, a = 0 })
for i, hex in ipairs(job.palette) do
  local n = tonumber(hex, 16)
  palette:setColor(i, Color { r = n >> 16, g = (n >> 8) & 255, b = n & 255, a = 255 })
  indexOf[hex], hexOf[i] = i, hex
end

local pc = app.pixelColor
local boxImage = Image { fromFile = job.box }
local function inBox(x, y)
  return x >= 0 and x < 48 and y >= 0 and y < 64 and pc.rgbaA(boxImage:getPixel(x, y)) > 0
end
local function isEdge(x, y)
  return inBox(x, y)
    and not (inBox(x + 1, y) and inBox(x - 1, y) and inBox(x, y + 1) and inBox(x, y - 1))
end

local INK = "0e0b14"
local base, image -- PixelLab's picture, and the layer being drawn on
local function put(x, y, hex)
  image:drawPixel(x, y, indexOf[hex] or error("#" .. hex .. " is not in the palette"))
end
local function was(x, y) return hexOf[base:getPixel(x, y)] end

local function eachPixel(visit)
  for y = 0, 63 do for x = 0, 47 do visit(x, y) end end
end
-- The front faces: rows count down from the cooktop's front rim (k = 0) at the floor's angle.
local function rim(x) return x < 24 and 27 + x // 2 or 50 - x // 2 end
local function on(x, k, hex) put(x, rim(x) + k, hex) end
local function line(x0, x1, k, hex) for x = x0, x1 do on(x, k, hex) end end

local function outline()
  eachPixel(function(x, y) if isEdge(x, y) then put(x, y, INK) end end)
end
-- PixelLab's burners differ a little from left to right: the left half is mirrored onto the right.
local function evenCooktop()
  eachPixel(function(x, y)
    if x >= 24 and y < rim(x) and inBox(x, y) and not isEdge(x, y) then
      local left = was(47 - x, y)
      if left and left ~= was(x, y) then put(x, y, left) end
    end
  end)
end

-- Repairs to the front, for the stoves that need them.
local repair = {}
-- Its chrome came out as black and grey specks: an even strip under the band, and one whole handle.
function repair.retro()
  line(3, 22, 0, "e8e4d7")
  line(3, 22, 5, "c02226")
  line(24, 44, 5, "9e2834")
  line(3, 23, 6, "abbecf")
  line(24, 44, 6, "8b9ab1")
  for k = 7, 10 do line(24, 44, k, "e8e4d7") end
  line(28, 41, 8, "8b9ab1")
  line(28, 41, 9, "41454d")
  line(27, 41, 19, "e8e4d7")
end

for _, stove in ipairs(job.stoves) do
  local sprite = Sprite(48, 64, ColorMode.INDEXED)
  sprite:setPalette(palette)
  sprite.transparentColor = 0
  local first = sprite.layers[1]
  local current
  local function finish() if current then sprite:newCel(current, 1, image, Point(0, 0)) end end
  local function layer(name)
    finish()
    current = sprite:newLayer()
    current.name = name
    image = Image(48, 64, ColorMode.INDEXED)
    image:clear(0)
  end
  layer("PixelLab")
  local raw = Image { fromFile = stove.base } or error("cannot read " .. stove.base)
  eachPixel(function(x, y)
    local p = raw:getPixel(x, y)
    if pc.rgbaA(p) > 0 then
      put(x, y, string.format("%02x%02x%02x", pc.rgbaR(p), pc.rgbaG(p), pc.rgbaB(p)))
    end
  end)
  base = image:clone()
  layer("outline")
  outline()
  layer("cooktop")
  evenCooktop()
  if repair[stove.set] then
    layer("front")
    repair[stove.set]()
  end
  finish()
  sprite:deleteLayer(first)
  sprite:newTag(1, 1).name = "stove-" .. stove.set .. "-se"
  sprite:newSlice(Rectangle(24, 52, 1, 1)).name = "anchor"
  local flat = Image(48, 64, ColorMode.INDEXED)
  flat:drawSprite(sprite, 1)
  local changed = { top = 0, front = 0 }
  eachPixel(function(x, y)
    if inBox(x, y) and not isEdge(x, y) and flat:getPixel(x, y) ~= base:getPixel(x, y) then
      local part = y < rim(x) and "top" or "front"
      changed[part] = changed[part] + 1
    end
  end)
  print(stove.set .. ": changed by hand, cooktop " .. changed.top .. ", sides and front " .. changed.front)
  sprite:saveAs(stove.out)
  sprite:close()
end
print("done")
