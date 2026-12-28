export function demo(cursor){
  const profiles=[
    ['Aarav Mehta','aarav.mehta','Mumbai','Maharashtra','400050','12 Lakeview Road, Bandra West','Rajesh Mehta'],
    ['Mira Shah','mira.shah','Ahmedabad','Gujarat','380015','24 Garden Lane, Satellite','Dev Shah'],
    ['Rohan Rao','rohan.rao','Hyderabad','Telangana','500033','18 Park Road, Jubilee Hills','Kiran Rao']
  ]
  const messages=profiles.map(([name,email,city,state,pin,address,father],i)=>`Sample match
👤Full name: ${name}
🤴Status: Active
📞Mobile phone: +91 00000 0000${i}
Email: ${email}@example.com
📞Telephone: 022 0000 000${i}
🎂Date of birth: 199${i}-08-14
👨The name of the father: ${father}
📆The date of registration: 0${i+1}.03.2020
🏘️Adres: ${address}
🏘️Adres: Flat 30${i}, Lakeview Apartments
🌃City: ${city}
🇺🇸Stat: ${state}
🏤Postal code: ${pin}
🗾Country: India
🔖Type: Individual
End of result`)
  return {messages:cursor?messages.slice(2):messages.slice(0,2),pagination:{page:cursor?2:1,totalPages:2,nextCursor:cursor?null:'sample-2'}}
}
