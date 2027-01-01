-- Trasy otwartych masywów nie są jeszcze przeniesione do Robloxa, więc listy są puste.
local JS = require(script.Parent.JS)
local function none() return JS.arr({ length = 0 }) end
return { TRACKS = none(), SECRET_TRACKS = none(), OBERLAND_CAREER = none(), SECRET_CAREER = { name = "Sekretne wyzwania", need = 0, events = none() } }
