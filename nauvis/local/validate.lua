local start=nil
local report={expected=0,built=0,reused=0,missing=0,unpowered=0,cleared=0,blockers={},locked=0,wrong=0,ghosts=0}
local check={}
local function install()
 local data=get_data()
 local anchor,plan=data[1],data[2]
 local s=game.surfaces.nauvis
 local player=game.players[1]
 local f=player and player.force or game.forces.player
 local box=game.create_inventory(1)
 local stack=box[1]
 assert(stack.import_stack(code)==0,'invalid blueprint')
 report.expected=#plan
 local x0,y0,x1,y1=1e8,1e8,-1e8,-1e8
 for _,q in ipairs(plan) do
  x0=math.min(x0,q[2]) y0=math.min(y0,q[3]) x1=math.max(x1,q[2]) y1=math.max(y1,q[3])
 end
 local ghosts=stack.build_blueprint{surface=s,force=f,by_player=player,position=anchor,skip_fog_of_war=true,build_mode=defines.build_mode.forced}
 report.ghosts=#ghosts
 for _,e in pairs(s.find_entities_filtered{area={{x0-5,y0-5},{x1+5,y1+5}},type={'tree','simple-entity'}}) do
  if e.to_be_deconstructed() then
   report.cleared=report.cleared+1
   e.destroy()
  end
 end
 local new={}
 for _,g in ipairs(ghosts) do
  if g.valid then
   local _,e=g.revive()
   if e and e.valid then
    report.built=report.built+1
    new[e.unit_number]=true
   end
  end
 end
 box.destroy()
 for _,v in ipairs(plan) do
  local n,x,y,dir,r,kind=v[1],v[2],v[3],v[4],v[5],v[6]
  local e=s.find_entity(n,{x,y})
  local why=nil
  if not e or e.position.x~=x or e.position.y~=y or e.force~=f then
   report.missing=report.missing+1
   why='occupied'
   for _,ob in pairs(s.find_entities_filtered{position={x,y}}) do
    if ob.type~='resource' then why=ob.name break end
   end
  else
   if not new[e.unit_number] then report.reused=report.reused+1 end
   local t=e.type
   if ((t=='inserter' or t=='transport-belt' or t=='underground-belt' or t=='splitter') and e.direction~=dir)
      or (t=='underground-belt' and e.belt_to_ground_type~=kind) then
    why='direction' report.wrong=report.wrong+1
   end
   if r~='' and t=='assembling-machine' then
    if not f.recipes[r] or not f.recipes[r].enabled then
     why='locked' report.locked=report.locked+1
    elseif not e.get_recipe() or e.get_recipe().name~=r then why='recipe' report.wrong=report.wrong+1 end
   end
   if t=='electric-pole' or t=='inserter' or t=='assembling-machine' or n=='electric-furnace' then check[#check+1]=e end
  end
  if why and #report.blockers<20 then table.insert(report.blockers,{n=n,x=x,y=y,why=why}) end
 end
end
local function finish()
 local active={}
 for _,e in pairs(game.surfaces.nauvis.find_entities_filtered{type={'generator','solar-panel','burner-generator','electric-energy-interface','fusion-generator'}}) do
  if e.electric_network_id then active[e.electric_network_id]=true end
 end
 report.noGrid=0
 for _,e in ipairs(check) do
  if not e.valid or not e.electric_network_id then report.noGrid=report.noGrid+1 end
  if not e.valid or not active[e.electric_network_id] then report.unpowered=report.unpowered+1 end
 end
 report.power=report.unpowered==0
 report.ok=report.missing+report.wrong+report.locked==0 and report.built+report.reused==report.expected
 helpers.write_file('validation.json',helpers.table_to_json(report),false)
end
script.on_event(defines.events.on_tick,function(ev)
 if not start then start=ev.tick install()
 elseif ev.tick==start+1 then finish() end
end)
