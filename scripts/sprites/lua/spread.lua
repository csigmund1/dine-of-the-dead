-- Copies one cel's picture to the layer's other cels in the same tag, each keeping its own
-- position: fix a face once, and every frame of the walk has it. Job: { file, layer, tag, frame }
-- (frame counts from 0 within the tag).
local handle = io.open(app.params.job)
local job = json.decode(handle:read("a"))
handle:close()

local sprite = app.open(job.file) or error("cannot open " .. job.file)
local function named(list, name)
  for _, item in ipairs(list) do
    if item.name == name then return item end
  end
  error('no "' .. name .. '" in ' .. job.file)
end
local layer, tag = named(sprite.layers, job.layer), named(sprite.tags, job.tag)
local from = layer:cel(tag.fromFrame.frameNumber + job.frame) or error("that frame has no cel")
local image = from.image:clone()
for n = tag.fromFrame.frameNumber, tag.toFrame.frameNumber do
  local cel = layer:cel(n)
  if cel and n ~= from.frameNumber then cel.image = image:clone() end
end
sprite:saveAs(job.file)
print("done")
