-- Sample data lives in its own demo workspace (a separate agency row), so it can
-- never mix with, or be counted alongside, real clients.
create function public.create_demo_workspace() returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles; aid uuid; own uuid; d date; t3 uuid; tm uuid; tw uuid; tp uuid;
  c1 uuid; c2 uuid; c3 uuid; u1 uuid; u2 uuid; u3 uuid;
  p1 uuid; p2 uuid; p3 uuid; p4 uuid; p5 uuid; k uuid; f uuid; up uuid; sfx text := substr(md5(gen_random_uuid()::text), 1, 5);
  img text := 'https://one47.online/assets/work/';
begin
  if not private.is_admin() then raise exception 'Only an owner can do this' using errcode = '42501'; end if;
  select * into me from public.profiles where id = private.my_profile();
  select pr.id into own from public.profiles pr join public.agencies a on a.id = pr.agency_id where pr.user_id = me.user_id and a.is_demo limit 1;
  if own is not null then return own; end if;
  perform set_config('app.silent', 'on', true);
  insert into public.agencies(name, website, email, logo_path, timezone, is_demo) select name, website, email, logo_path, timezone, true from public.agencies where id = me.agency_id returning id into aid;
  select (now() at time zone timezone)::date into d from public.agencies where id = aid;
  insert into public.profiles(user_id, agency_id, role, full_name, email, title, is_current) values (me.user_id, aid, 'super_admin', me.full_name, me.email, me.title, false) returning id into own;
  insert into public.profiles(agency_id, role, full_name, email, title) values (aid,'team','Aarav Mehta','aarav@example.com','3D lead') returning id into t3;
  insert into public.profiles(agency_id, role, full_name, email, title) values (aid,'team','Isha Kapoor','isha@example.com','Motion designer') returning id into tm;
  insert into public.profiles(agency_id, role, full_name, email, title) values (aid,'team','Kabir Sethi','kabir@example.com','Shopify developer') returning id into tw;
  insert into public.profiles(agency_id, role, full_name, email, title) values (aid,'team','Naina Rao','naina@example.com','Account manager') returning id into tp;

  insert into public.clients(agency_id, slug, company, contact_name, contact_email, manager_id, last_activity_at) values (aid,'lumen-hair-'||sfx,'Lumen Hair','Hana Mori','hana@example.com',tp, now()-interval '2 hours') returning id into c1;
  insert into public.clients(agency_id, slug, company, contact_name, contact_email, manager_id, last_activity_at) values (aid,'fieldnote-coffee-'||sfx,'Fieldnote Coffee','Owen Pryce','owen@example.com',own, now()-interval '1 day') returning id into c2;
  insert into public.clients(agency_id, slug, company, contact_name, contact_email, manager_id, portal_active, last_activity_at) values (aid,'arcwell-homes-'||sfx,'Arcwell Homes','Sofia Lindqvist','sofia@example.com',tp,false, now()-interval '9 days') returning id into c3;
  insert into public.profiles(agency_id, client_id, role, full_name, email) values (aid,c1,'client','Hana Mori','hana@example.com') returning id into u1;
  insert into public.profiles(agency_id, client_id, role, full_name, email) values (aid,c2,'client','Owen Pryce','owen@example.com') returning id into u2;
  insert into public.profiles(agency_id, client_id, role, full_name, email) values (aid,c3,'client','Sofia Lindqvist','sofia@example.com') returning id into u3;

  insert into public.projects(client_id,name,description,category,start_date,due_date,manager_id) values (c1,'Product film','A 30-second 3D launch film for the new hair oil range, with cut-downs for social.','3D Motion Renders',d-38,d+24,t3) returning id into p1;
  insert into public.projects(client_id,name,description,category,start_date,due_date,manager_id) values (c1,'Shopify store','A new storefront with product pages, tracking and launch checks.','Website Development',d-24,d+45,tw) returning id into p2;
  insert into public.projects(client_id,name,description,category,start_date,due_date,manager_id,status) values (c1,'Brand refresh','Updated logo, colour and packaging guidelines.','Brand Identity',d-110,d-45,tm,'completed') returning id into p3;
  insert into public.projects(client_id,name,description,category,start_date,due_date,manager_id) values (c2,'Launch campaign','Meta ads creative and setup for the subscription launch.','Meta Ads',d-18,d+30,tp) returning id into p4;
  insert into public.projects(client_id,name,description,category,start_date,due_date,manager_id,status) values (c3,'Show home renders','Exterior and interior visualisation for two show homes.','Architectural Visualization',d-30,d+50,t3,'on_hold') returning id into p5;

  insert into public.milestones(client_id,project_id,title,due_date,completed_on,position) values
    (c1,p1,'Script and storyboard',d-28,d-29,1),(c1,p1,'Look development',d-12,d-10,2),(c1,p1,'Animation',d+6,null,3),(c1,p1,'Render and grade',d+17,null,4),(c1,p1,'Final delivery',d+24,null,5),
    (c1,p2,'Research and planning',d-14,d-15,1),(c1,p2,'UI/UX design',d-3,null,2),(c1,p2,'Website development',d+22,null,3),(c1,p2,'Testing and quality check',d+38,null,4),(c1,p2,'Store launch',d+45,null,5),
    (c1,p3,'Discovery',d-98,d-98,1),(c1,p3,'Identity system',d-70,d-72,2),(c1,p3,'Guidelines delivered',d-45,d-46,3),
    (c2,p4,'Campaign plan',d-8,d-8,1),(c2,p4,'Creative set one',d+5,null,2),(c2,p4,'Campaign launch',d+12,null,3),(c2,p4,'First results review',d+30,null,4),
    (c3,p5,'Model build',d-5,null,1),(c3,p5,'Draft renders',d+20,null,2),(c3,p5,'Final renders',d+50,null,3);

  insert into public.tasks(client_id,project_id,title,description,category,priority,status,start_date,due_date,assignee_id,completed_at,created_at) values
    (c1,p1,'Write the film script','One page, three beats: source, pour, shine.','Pre-production','medium','completed',d-38,d-34,tp,now()-interval '35 days',now()-interval '38 days'),
    (c1,p1,'Draw the storyboard','Twelve frames with camera notes.','Pre-production','medium','completed',d-34,d-28,tm,now()-interval '29 days',now()-interval '36 days'),
    (c1,p1,'Model the bottle and dropper','Accurate to the supplied technical drawing.','3D','high','completed',d-27,d-20,t3,now()-interval '20 days',now()-interval '30 days'),
    (c1,p1,'Build glass and oil materials','Match the amber tone in the reference photos.','3D','high','completed',d-20,d-11,t3,now()-interval '10 days',now()-interval '22 days'),
    (c1,p1,'Animate the pour shot','Slow macro pour with the label in focus by the end.','3D','high','in_progress',d-9,d+4,t3,null,now()-interval '12 days'),
    (c1,p1,'Animate the range line-up','All five bottles, one continuous move.','3D','medium','in_progress',d-4,d+6,tm,null,now()-interval '12 days'),
    (c1,p1,'Edit the vertical cut-down','Fifteen seconds for Reels.','Edit','medium','upcoming',d+8,d+16,tm,null,now()-interval '6 days'),
    (c1,p1,'Final render and grade','4K master plus social exports.','3D','urgent','not_started',d+10,d+17,t3,null,now()-interval '6 days'),
    (c1,p2,'Map the store structure','Collections, navigation and page list.','Planning','medium','completed',d-24,d-18,tw,now()-interval '18 days',now()-interval '24 days'),
    (c1,p2,'Design the product page','Desktop and mobile. Please check the ingredient section and the size picker.','UI/UX','high','awaiting_approval',d-12,d+1,tm,null,now()-interval '16 days'),
    (c1,p2,'Design the collection page','Filters by hair type.','UI/UX','medium','revision_required',d-12,d-2,tm,null,now()-interval '16 days'),
    (c1,p2,'Set up payment and shipping','Waiting on the final shipping zones.','Development','medium','on_hold',d-2,d+14,tw,null,now()-interval '10 days'),
    (c1,p2,'Build the theme','Product, collection and home templates.','Development','high','upcoming',d+3,d+22,tw,null,now()-interval '10 days'),
    (c1,p3,'Redraw the logo','Cleaner at small sizes.','Brand','high','completed',d-100,d-80,tm,now()-interval '82 days',now()-interval '105 days'),
    (c1,p3,'Choose the colour palette','Primary, support and packaging tints.','Brand','medium','completed',d-80,d-70,tm,now()-interval '72 days',now()-interval '100 days'),
    (c1,p3,'Write the brand guidelines','28 pages, print and screen.','Brand','medium','completed',d-68,d-46,tp,now()-interval '46 days',now()-interval '90 days'),
    (c2,p4,'Plan audiences and budget','Three audiences, one test budget.','Ads','high','completed',d-18,d-9,tp,now()-interval '8 days',now()-interval '18 days'),
    (c2,p4,'Install tracking','Pixel, events and a test purchase.','Ads','high','completed',d-10,d-6,tw,now()-interval '5 days',now()-interval '14 days'),
    (c2,p4,'Design six static ads','Three angles, two formats each.','Creative','high','under_review',d-7,d+2,tm,null,now()-interval '9 days'),
    (c2,p4,'Edit the founder video','Forty seconds with captions.','Creative','medium','in_progress',d-5,d-1,tm,null,now()-interval '9 days'),
    (c2,p4,'Write the ad copy','Five headlines and five descriptions.','Creative','medium','awaiting_approval',d-6,d+3,tp,null,now()-interval '8 days'),
    (c2,p4,'Launch the campaign','Go live after approval.','Ads','urgent','upcoming',d+10,d+12,tp,null,now()-interval '8 days'),
    (c3,p5,'Model the exterior','From the March drawing set.','3D','high','completed',d-30,d-12,t3,now()-interval '12 days',now()-interval '30 days'),
    (c3,p5,'Model the interiors','Paused while the floor plan is revised.','3D','medium','on_hold',d-12,d-4,t3,null,now()-interval '28 days');

  select id into k from public.tasks where client_id=c1 and title='Design the product page';
  insert into public.files(client_id,project_id,task_id,name,description,category,external_url,mime,approval,uploaded_by,created_at) values
    (c1,p2,k,'Product page preview','Hero and ingredient section.','Website designs',img||'3d-static/oils-t.webp','image/webp','pending',tm,now()-interval '2 hours') returning id into f;
  insert into public.files(client_id,project_id,name,description,category,external_url,mime,approval,uploaded_by,created_at) values
    (c1,p1,'Hair oil still','Approved look for the glass and oil.','3D renders',img||'3d-static/oils-t.webp','image/webp','approved',t3,now()-interval '11 days'),
    (c1,p1,'Shampoo still','Lighting test for the range line-up.','3D renders',img||'3d-static/hair-shampoo-2-0-t.webp','image/webp','pending',t3,now()-interval '1 day'),
    (c1,p1,'Blow dry cream still','Used on the product page.','3D renders',img||'3d-static/luxx-blow-dry-cream-t.webp','image/webp','not_needed',t3,now()-interval '5 days'),
    (c1,p2,'Current store reference','The live store we are replacing.','Website links','https://one47.online/shopify-development',null,'not_needed',tw,now()-interval '20 days'),
    (c3,p5,'Exterior draft one','First camera angle.','3D renders',img||'stalls/render-1-54-t.webp','image/webp','not_needed',t3,now()-interval '12 days');

  insert into public.updates(client_id,project_id,kind,title,body,author_id,created_at) values
    (c1,p1,'completed','Glass and oil look signed off','The amber tone now matches your reference photos. Aarav has moved on to animating the pour shot.',tp,now()-interval '9 days') returning id into up;
  insert into public.update_reads(update_id,client_id,profile_id,read_at) values (up,c1,u1,now()-interval '8 days');
  insert into public.comments(client_id,update_id,author_id,body,created_at) values (c1,up,u1,'Lovely. The warm tone is exactly right.',now()-interval '8 days');
  insert into public.updates(client_id,project_id,kind,title,body,author_id,created_at) values
    (c1,p2,'blocker','Shipping zones needed','We need your final shipping zones before we can set up checkout. Everything else on the store is moving.',tw,now()-interval '3 days'),
    (c1,null,'upcoming','What is next this week','Pour shot animation finishes, the product page is ready for your review, and the collection page gets its second round.',tp,now()-interval '3 hours'),
    (c2,p4,'current','Ads in design','Six static ads are in internal review. The founder video is a day behind because we re-recorded the intro.',tp,now()-interval '1 day');

  insert into public.reviews(client_id,task_id,subject,decision,note,author_id,created_at) select c1,id,title,'revision','The filters are hard to spot on mobile. Could they sit above the products?',u1,now()-interval '2 days' from public.tasks where client_id=c1 and title='Design the collection page';
  insert into public.reviews(client_id,file_id,subject,decision,note,author_id,created_at) select c1,id,name,'approved','Approved. Great work.',u1,now()-interval '10 days' from public.files where client_id=c1 and name='Hair oil still';
  insert into public.comments(client_id,task_id,author_id,body,created_at) values (c1,k,tm,'Both sizes are in the preview. The picker is easiest to judge on your phone.',now()-interval '2 hours');
  insert into public.comments(client_id,author_id,body,created_at) values
    (c1,u1,'Could we see the pour shot before the weekend?',now()-interval '26 hours'),(c1,tp,'Yes. Aarav will share a preview on Friday afternoon.',now()-interval '24 hours'),
    (c2,u2,'Is the launch date still on track?',now()-interval '20 hours');
  insert into public.internal_notes(client_id,author_id,body,created_at) values (c1,tp,'Hana prefers calls before 3pm Tokyo time. Chase shipping zones on Monday.',now()-interval '3 days');
  insert into public.events(client_id,project_id,title,kind,starts_at,link) values
    (c1,p1,'Animation review call','meeting',(d+2)::timestamp at time zone 'Asia/Kolkata' + interval '11 hours','https://meet.example.com/lumen'),
    (c1,p2,'Store goes live','launch',(d+45)::timestamp at time zone 'Asia/Kolkata' + interval '10 hours',null),
    (c2,p4,'Campaign goes live','launch',(d+12)::timestamp at time zone 'Asia/Kolkata' + interval '9 hours',null);
  insert into public.activity(client_id,actor_id,kind,summary,path,created_at) values
    (c1,tp,'update','Update posted: What is next this week','updates',now()-interval '3 hours'),(c1,tm,'status','Design the product page moved to awaiting approval','approvals',now()-interval '2 hours'),
    (c1,t3,'file','File shared: Shampoo still','files',now()-interval '1 day'),(c1,u1,'review','Client requested changes to Design the collection page','approvals',now()-interval '2 days'),
    (c1,t3,'milestone','Milestone reached: Look development','timeline',now()-interval '10 days'),(c2,tp,'update','Update posted: Ads in design','updates',now()-interval '1 day'),(c2,u2,'comment','New message','messages',now()-interval '20 hours');
  insert into public.notifications(profile_id,client_id,kind,title,body,link,created_at) values
    (own,c1,'client_review','Lumen Hair requested changes to Design the collection page','The filters are hard to spot on mobile.','/admin/approvals',now()-interval '2 days'),
    (own,c2,'client_message','Owen Pryce sent a message','Is the launch date still on track?','/admin/messages?client='||c2,now()-interval '20 hours');
  insert into public.notifications(profile_id,client_id,kind,title,body,link,created_at) select u1,c1,'approval_request','Your approval is needed','Design the product page','/portal/'||slug||'/approvals',now()-interval '2 hours' from public.clients where id=c1;
  return own;
end $$;

create function public.delete_demo_workspace() returns void language plpgsql security definer set search_path = '' as $$
declare aid uuid; live uuid;
begin
  select a.id into aid from public.agencies a join public.profiles p on p.agency_id = a.id where a.is_demo and p.user_id = auth.uid() and p.role = 'super_admin' limit 1;
  if aid is null then return; end if;
  delete from public.agencies where id = aid;
  select p.id into live from public.profiles p where p.user_id = auth.uid() order by p.created_at limit 1;
  update public.profiles set is_current = true where id = live;
end $$;
revoke all on function public.create_demo_workspace, public.delete_demo_workspace from public, anon, authenticated;
grant execute on function public.create_demo_workspace, public.delete_demo_workspace to authenticated;
