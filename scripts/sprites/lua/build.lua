-- Builds a layered .aseprite file from a job that recipe.ts has resolved:
--   { out, width, height, anchor = {x, y}, palette = { "rrggbb", … },
--     layers = { name, … } (bottom to top), hidden = { name = true },
--     animations = { { tag, ms, frames, cels = { [layer] = { [frame] = { piece, … } } } } } }
-- A piece: { png, mask = { { x0 =, y0 =, x1 =, y1 =, only = { "rrggbb", … }? }, … }?, dx, dy,
--            recolor = { from = to }?, paint = { { x, y, "rrggbb" | "" }, … }? }
local handle = io.open(app.params.job)
local job = json.decode(handle:read("a"))
handle:close()

-- Indexed colour, 0 transparent, so nothing off the palette can get in.
local sprite = Sprite(job.width, job.height, ColorMode.INDEXED)
local palette = Palette(#job.palette + 1)
palette:setColor(0, Color { r = 0, g = 0, b = 0, a = 0 })
local indexOf = {}
for i, hex in ipairs(job.palette) do
  local n = tonumber(hex, 16)
  palette:setColor(i, Color { r = n >> 16, g = (n >> 8) & 255, b = n & 255, a = 255 })
  indexOf[hex] = i
end
sprite:setPalette(palette)
sprite.transparentColor = 0

local function index(hex, where)
  return indexOf[hex] or error(where .. ": #" .. hex .. " is not in the palette")
end

local sources = {}
-- A PNG as palette indexes: source[y][x], 0 transparent.
local function source(path)
  if sources[path] then return sources[path] end
  local image = Image { fromFile = path } or error("cannot read " .. path)
  if image.colorMode ~= ColorMode.RGB then
    local rgb = Sprite { fromFile = path }
    app.command.ChangePixelFormat { format = "rgb" }
    image = Image(rgb.width, rgb.height, ColorMode.RGB)
    image:drawSprite(rgb, 1)
    rgb:close()
  end
  local rows = {}
  for y = 0, image.height - 1 do
    rows[y] = {}
    for x = 0, image.width - 1 do
      local p = image:getPixel(x, y)
      rows[y][x] = 0
      if app.pixelColor.rgbaA(p) > 0 then
        local hex = string.format("%02x%02x%02x", app.pixelColor.rgbaR(p), app.pixelColor.rgbaG(p),
          app.pixelColor.rgbaB(p))
        rows[y][x] = index(hex, path .. " (" .. x .. ", " .. y .. ")")
      end
    end
  end
  rows.width, rows.height = image.width, image.height
  sources[path] = rows
  return rows
end

local function stamp(image, piece)
  local art = source(piece.png)
  local recolor = {}
  for from, to in pairs(piece.recolor or {}) do recolor[index(from, "recolor")] = index(to, "recolor") end
  local function put(x, y, i)
    x, y = x + piece.dx, y + piece.dy
    if x >= 0 and y >= 0 and x < job.width and y < job.height then image:drawPixel(x, y, i) end
  end
  local boxes = piece.mask or { { x0 = 0, y0 = 0, x1 = art.width - 1, y1 = art.height - 1 } }
  for _, box in ipairs(boxes) do
    local only
    if box.only then
      only = {}
      for _, hex in ipairs(box.only) do only[index(hex, "only")] = true end
    end
    for y = box.y0, math.min(box.y1, art.height - 1) do
      for x = box.x0, math.min(box.x1, art.width - 1) do
        local i = art[y][x]
        if i ~= 0 and (not only or only[i]) then
          put(x, y, recolor[i] or i)
        end
      end
    end
  end
  -- Paint is in the piece's own coordinates, so it moves with it.
  for _, dot in ipairs(piece.paint or {}) do
    put(dot[1], dot[2], dot[3] == "" and 0 or index(dot[3], "paint"))
  end
end

local layers = {}
for i, name in ipairs(job.layers) do
  local layer = i == 1 and sprite.layers[1] or sprite:newLayer()
  layer.name = name
  layer.isVisible = not job.hidden[name]
  layers[name] = layer
end

-- All frames before any tag: a frame added after a tag would stretch it.
local total = 0
for _, animation in ipairs(job.animations) do total = total + animation.frames end
for at = 2, total do sprite:newEmptyFrame(at) end

local first = 1
for _, animation in ipairs(job.animations) do
  for n = 0, animation.frames - 1 do
    local at = first + n
    sprite.frames[at].duration = animation.ms / 1000
    for name, cels in pairs(animation.cels) do
      local image = Image(job.width, job.height, ColorMode.INDEXED)
      image:clear(0)
      for _, piece in ipairs(cels[n + 1] or {}) do stamp(image, piece) end
      if not image:isEmpty() then
        -- Trimmed, so a part that only moves has the same picture in every cel (spread.lua).
        local box = image:shrinkBounds()
        sprite:newCel(layers[name], at, Image(image, box), Point(box.x, box.y))
      end
    end
  end
  local tag = sprite:newTag(first, first + animation.frames - 1)
  tag.name = animation.tag
  first = first + animation.frames
end

local anchor = sprite:newSlice(Rectangle(0, 0, job.width, job.height))
anchor.name = "anchor"
anchor.pivot = Point(job.anchor.x, job.anchor.y)

sprite:saveAs(job.out)
print("done")
