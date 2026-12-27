local started=false
local function send(a) helpers.write_file('result.json',helpers.table_to_json(a),false) end
local function scan()
 local surf=game.surfaces.nauvis
 if not surf then send({error='나우비스가 없는 세이브는 아직 읽을 수 없어.'}) return end
 local ply=game.players[1]
 local f=ply and ply.force or game.forces.player
 local states={}
 for k,v in pairs(defines.entity_status) do states[v]=k end
 local a={entities={},geo={},water={},recipes={},counts={},inventory={},rates={},surface='nauvis',played=game.ticks_played,hand=1+f.inserter_stack_size_bonus,tick=game.tick,version=script.active_mods.base}
 local skip={['tile-ghost']=true,['construction-robot']=true,['logistic-robot']=true,['character']=true,['item-request-proxy']=true}
 local x0,y0,x1,y1=1e8,1e8,-1e8,-1e8
 local function box(e)
  local p=e.position
  return {n=e.name,t=e.type,x=p.x,y=p.y,d=e.direction,w=e.tile_width,h=e.tile_height}
 end
 local active={}
 for _,e in pairs(surf.find_entities_filtered{type={'generator','solar-panel','burner-generator','electric-energy-interface','fusion-generator'}}) do
  if e.electric_network_id then active[e.electric_network_id]=true end
 end
 for _,e in pairs(surf.find_entities_filtered{force=f}) do
  local t=e.type
  if not skip[t] then
   local v=box(e)
   if t=='entity-ghost' then
    v.ghost=true v.n=e.ghost_name v.t=e.ghost_type
   else
    a.counts[v.n]=(a.counts[v.n] or 0)+1
    if t=='assembling-machine' or t=='furnace' or t=='rocket-silo' then
     local r=e.get_recipe()
     v.r=r and r.name
    end
    if t=='mining-drill' and e.mining_target then v.r=e.mining_target.name end
    if t=='underground-belt' then v.u=e.belt_to_ground_type end
    if t=='transport-belt' or t=='underground-belt' or t=='splitter' then
     if t=='transport-belt' and #e.belt_neighbours.outputs==0 then v.belt_end=true end
     local names,seen={},{}
     for i=1,e.get_max_transport_line_index() do
      for _,item in pairs(e.get_transport_line(i).get_contents()) do
       if not seen[item.name] then names[#names+1]=item.name seen[item.name]=true end
      end
     end
     if #names>0 then v.items=names end
    elseif t=='electric-pole' then v.live=active[e.electric_network_id] or false
    elseif t=='assembling-machine' or t=='furnace' or t=='lab' or t=='mining-drill' or t=='generator' then v.s=states[e.status] end
   end
   a.entities[#a.entities+1]=v
   if v.t=='assembling-machine' or v.t=='transport-belt' or v.t=='furnace' then
    x0=math.min(x0,v.x) x1=math.max(x1,v.x) y0=math.min(y0,v.y) y1=math.max(y1,v.y)
   end
  end
 end
 if x0>x1 then x0,y0,x1,y1=0,0,0,0 end
 local bounds={{x0-160,y0-160},{x1+160,y1+160}}
 if (x1-x0+320)*(y1-y0+320)<=5000000 then
  for _,e in pairs(surf.find_entities_filtered{area=bounds,type={'cliff','tree','simple-entity'}}) do a.geo[#a.geo+1]=box(e) end
  local rows={}
  for _,tile in pairs(surf.find_tiles_filtered{area=bounds,collision_mask='water_tile'}) do
   local p=tile.position
   local row=rows[p.y] or {}
   row[#row+1]=p.x
   rows[p.y]=row
  end
  for y,row in pairs(rows) do
   table.sort(row)
   local first=row[1]
   for i,x in ipairs(row) do
    if row[i+1]~=x+1 then a.water[#a.water+1]={first,y,x} first=row[i+1] end
   end
  end
 else a.partial_terrain=true end
 local bag=ply and ply.get_main_inventory()
 if bag then for _,item in pairs(bag.get_contents()) do if item.quality=='normal' then a.inventory[item.name]=item.count end end end
 local allow=prototypes.entity['assembling-machine-2'].crafting_categories
 local smelt=prototypes.entity['electric-furnace'].crafting_categories
 for _,r in pairs(f.recipes) do
  local category=nil
  for _,c in pairs(r.categories or {r.category}) do
   if smelt[c] then category='smelting' break end
   if allow[c] then category='crafting' end
  end
  local ingredients,products=r.ingredients,r.products
  if category and not r.hidden and #ingredients<=3 and #ingredients>0 and #products==1 and products[1].type=='item' and products[1].amount and products[1].name==r.name and (products[1].probability or 1)==1 then
   local inputs,valid={},true
   for _,i in pairs(ingredients) do
    if i.type~='item' then valid=false break end
    inputs[i.name]=i.amount
   end
   if valid then a.recipes[#a.recipes+1]={name=r.name,inputs=inputs,amount=products[1].amount,category=category,time=r.energy,enabled=r.enabled} end
  end
 end
 local q=f.get_item_production_statistics(surf)
 for name,_ in pairs(q.input_counts) do
  local k=type(name)=='table' and name.name or name
  local function rate(side)
   return q.get_flow_count{name=k,category=side,precision_index=defines.flow_precision_index.ten_minutes,count=true}/10
  end
  a.rates[k]={rate('input'),rate('output')}
 end
 send(a)
end
script.on_event(defines.events.on_tick,function()if not started then started=true scan() end end)

